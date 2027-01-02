import { describe, expect, it } from 'vitest';
import { EventKind, RejectReason } from '../../src/shared/events';
import { geometryOf } from '../../src/shared/scenarios';
import { cellOf } from '../../src/sim/data/terrain';
import { Sim } from '../../src/sim/sim';
import { LandingState, landingOfDivision, seaHint, seaOrderLanding } from '../../src/sim/systems/landings';
import { overSeaFrom } from '../../src/sim/systems/movement';
import type { World } from '../../src/sim/world';
import { loadAssets, tagsOf } from '../../tools/headless/assets';

// ROADMAP R570, ADR-1468: Algiers and Marseilles are one landmass, by the Strait of Gibraltar. An order from the one to the other was a march, by Morocco and Spain, and with those at peace it was
// refused, in 1848 as in 1938: a ship was sent for only to another landmass.

type Place = readonly [lon: number, lat: number];
const ALGIERS: Place = [3.0, 36.6];
const ORAN: Place = [-0.6, 35.6];
const MARSEILLES: Place = [5.4, 43.4];
const TOULON: Place = [5.95, 43.2];
const LYONS: Place = [4.85, 45.75];
const AJACCIO: Place = [8.8, 41.95];
const MADRID: Place = [-3.7, 40.4];
const BARCELONA: Place = [2.1, 41.45];
const BERN: Place = [7.45, 46.95];
const CARTAGENA: Place = [-1.0, 37.65];
const HANOVER: Place = [9.7, 52.4];
const BREMEN: Place = [8.8, 53.08];
const DUNKIRK: Place = [2.4, 51.0];
const AMSTERDAM: Place = [4.9, 52.4];

function stage(scenario: '1805' | '1848' | '1938') {
  const { w: W, h: H } = geometryOf(scenario, 'M');
  const tag = tagsOf(scenario);
  const FRA = Array.from({ length: 300 }, (_, i) => i + 1).find((n) => tag(n) === 'FRA')!;
  const at = ([lon, lat]: Place): [number, number] => cellOf(lon, lat, W, H) as [number, number];
  const cell = (p: Place): number => Math.floor(at(p)[1]) * W + Math.floor(at(p)[0]);
  /** France is the player's; the two divisions of its own nearest `from` stand there. */
  const start = (from: Place): { sim: Sim; w: World; ids: number[]; where: (id: number) => number } => {
    const sim = new Sim({ scenario, seed: 3, assets: loadAssets(scenario, 'M'), options: { size: 'M' } });
    const w = sim.world;
    sim.command({ kind: 'setPlayer', nation: FRA });
    sim.step(1);
    const c = w.formations.cols;
    const [x, y] = at(from);
    const off = (id: number): number => Math.hypot(c.x[id]! - x, c.y[id]! - y);
    const ids = [...w.formations.ids()].filter((id) => c.nation[id] === FRA && !w.isFleet(id) && !w.isWing(id) && !w.offLand(id)).sort((a, b) => off(a) - off(b) || a - b).slice(0, 2);
    for (const id of ids) {
      [c.x[id], c.y[id]] = w.cellPoint(cell(from));
      c.moving[id] = 0;
      c.home[id] = 0;
      w.paths.delete(id);
    }
    return { sim, w, ids, where: (id) => Math.floor(c.y[id]!) * W + Math.floor(c.x[id]!) };
  };
  /** The player's order of all of them to `to`, taken this hour: why each was refused that was. */
  const order = (sim: Sim, ids: readonly number[], to: Place): number[] => {
    const [x, y] = at(to);
    const why: number[] = [];
    for (const id of ids) sim.command({ kind: 'moveFormation', id, x, y, nation: FRA });
    sim.step(1, ({ out }) => {
      for (let i = 0; i < out.events.length; i += 6) if (out.events[i + 1] === EventKind.MoveRejected && ids.includes(out.events[i + 2]!)) why.push(out.events[i + 4]!);
      out.events.length = 0;
      out.fires.length = 0;
    });
    return why;
  };
  /** The land within `r` cells of `c` is nation `n`'s. */
  const give = (w: World, c: number, r: number, n: number): void => {
    for (let k = 0; k < W * H; k++) if (w.cells.controller[k] !== 0 && Math.hypot((k % W) - (c % W), Math.floor(k / W) - Math.floor(c / W)) <= r) {
        w.setOwner(k, n);
        w.setController(k, n);
      }
  };
  return { W, FRA, at, cell, start, order, give };
}

for (const scenario of ['1848', '1938'] as const) {
  describe(`${scenario}: over the sea to one's own landmass (ROADMAP R570)`, () => {
    const { W, FRA, at, cell, start, order, give } = stage(scenario);
    const near = (a: number, b: number): number => Math.hypot((a % W) - (b % W), Math.floor(a / W) - Math.floor(b / W));

    it('from Algiers to Marseilles by ship, as to Corsica', () => {
      const went = [MARSEILLES, AJACCIO].map((to) => {
        const { sim, w, ids, where } = start(ALGIERS);
        expect(overSeaFrom(w, cell(ALGIERS), ...at(to)), 'another landmass').toBe(to === AJACCIO);
        // The cursor's word, the landing on the map and the order are one.
        const hint = seaHint(w, ids, ...at(to));
        expect([hint.how, hint.marks.map((m) => [m.water, m.land])]).toEqual([1, [[hint.water, hint.land]]]);
        expect(seaOrderLanding(w, ids[0]!, ...at(to))).toMatchObject({ water: hint.water, land: hint.land });
        expect(order(sim, ids, to)).toEqual([]);
        const l = landingOfDivision(w, ids[0]!)!;
        expect(landingOfDivision(w, ids[1]!)).toBe(l);
        // From a port that they come to on foot, not Toulon.
        expect(near(w.ports[l.port]!.cell, cell(ALGIERS))).toBeLessThan(near(w.ports[l.port]!.cell, cell(to)));
        let days = 0;
        for (; days < 60 && !ids.every((id) => !w.offLand(id) && near(where(id), cell(to)) < 8); days++) sim.step(24);
        expect(ids.map((id) => w.cells.controller[where(id)])).toEqual([FRA, FRA]);
        return days;
      });
      expect(Math.max(...went)).toBeLessThan(25);
    });
    it('at sea for Corsica, it is turned to Marseilles; and back, for Oran, to the port it came from', () => {
      const { sim, w, ids } = start(ALGIERS);
      order(sim, ids, AJACCIO);
      const l = landingOfDivision(w, ids[0]!)!;
      while (l.state !== LandingState.sailing) sim.step(1);
      order(sim, ids, MARSEILLES);
      expect([l.state, l.target]).toEqual([LandingState.sailing, cell(MARSEILLES)]);
      order(sim, ids, ORAN);
      expect([l.state, l.then]).toEqual([LandingState.returning, cell(ORAN)]);
    });
    it('gathering for Corsica, it gathers for Marseilles, with the ships it has', () => {
      const { sim, w, ids } = start(ALGIERS);
      order(sim, ids, AJACCIO);
      const l = landingOfDivision(w, ids[0]!)!;
      const [port, fleets] = [l.port, [...l.fleets]];
      expect(l.state).toBe(LandingState.gathering);
      order(sim, ids, MARSEILLES);
      expect([l.state, l.target, l.port, l.fleets]).toEqual([LandingState.gathering, cell(MARSEILLES), port, fleets]);
    });
    it('by road where one leads there, as before', () => {
      for (const [from, to] of [[MARSEILLES, LYONS], [LYONS, TOULON], [ALGIERS, ORAN]] as const) {
        const { sim, w, ids } = start(from);
        expect(seaHint(w, ids, ...at(to))).toMatchObject({ how: 0, marks: [] });
        expect(order(sim, ids, to)).toEqual([]);
        expect(ids.map((id) => landingOfDivision(w, id))).toEqual([undefined, undefined]);
        expect(ids.map((id) => w.formations.cols.moving[id])).toEqual([1, 1]);
      }
    });
    it('with its ports in Africa lost, to Marseilles as before, and to Corsica for want of a port', () => {
      const { sim, w, ids } = start(ALGIERS);
      const spain = w.cells.controller[cell(MADRID)]!;
      for (const p of w.ports) if (w.cells.controller[p.cell] === FRA && near(p.cell, cell(ALGIERS)) < 35) give(w, p.cell, 1, spain);
      give(w, cell(ALGIERS), 0, FRA);
      give(w, cell([3.0, 36.0]), 1.5, FRA);
      expect(seaHint(w, ids, ...at(MARSEILLES))).toMatchObject({ how: 0, marks: [] });
      const long = scenario === '1848' ? RejectReason.LongWay : RejectReason.NoRoute;
      expect(order(sim, ids, MARSEILLES)).toEqual([long, long]);
      expect(order(sim, ids, AJACCIO)).toEqual([RejectReason.NoPort, RejectReason.NoPort]);
    });
    it('neither by road nor by ship: refused with its reason, as before', () => {
      const { sim, w, ids } = start(ALGIERS);
      // Inland in France (in 1848 by a march home, round by Suez and the Caucasus), and a state's at peace, inland and by the sea.
      const long = scenario === '1848' ? RejectReason.LongWay : RejectReason.NoRoute;
      for (const [to, why] of [[LYONS, long], [BERN, RejectReason.NoRoute], [MADRID, RejectReason.NoRoute], [BARCELONA, RejectReason.NoRoute]] as const) {
        expect(seaHint(w, ids, ...at(to))).toMatchObject({ how: 0, marks: [] });
        expect(order(sim, ids, to), String(to)).toEqual([why, why]);
      }
    });
  });
}

describe('to a port that a way leads to (ROADMAP R570)', () => {
  it('1848: from Oran to Algiers, not to Cartagena, which is nearer, over the sea, and France\'s too', () => {
    const { FRA, cell, start, order, give } = stage('1848');
    const { sim, w, ids } = start(ORAN);
    give(w, cell(CARTAGENA), 3, FRA);
    expect(w.ports.filter((p) => w.cells.controller[p.cell] === FRA).map((p) => p.name)).toEqual(expect.arrayContaining(['Cartagena', 'Algiers']));
    expect(order(sim, ids, MARSEILLES)).toEqual([]);
    expect(ids.map((id) => w.ports[landingOfDivision(w, id)!.port]!.name)).toEqual(['Algiers', 'Algiers']);
  });
});

describe('1805: from Hanover, with states at peace all about it', () => {
  it('to the Flemish coast it marches over them, as before (ROADMAP R565); from their ground no way leads to a port', () => {
    const { at, start, order } = stage('1805');
    const { sim, w, ids, where } = start(HANOVER);
    expect(seaHint(w, ids, ...at(DUNKIRK))).toMatchObject({ how: 0, marks: [] });
    expect(order(sim, ids, DUNKIRK)).toEqual([]);
    expect(ids.map((id) => landingOfDivision(w, id))).toEqual([undefined, undefined]);
    expect(ids.map((id) => [w.formations.cols.moving[id], w.formations.cols.home[id] !== 0])).toEqual([[1, true], [1, true]]);
    const FRA = w.formations.cols.nation[ids[0]!]!;
    for (let h = 0; h < 24 * 20 && w.cells.controller[where(ids[0]!)] === FRA; h++) sim.step(1);
    expect(w.cells.controller[where(ids[0]!)]).not.toBe(FRA);
    expect(order(sim, [ids[0]!], AJACCIO)).toEqual([RejectReason.NoRoute]);
  });
  it('to Amsterdam, an ally\'s, no way leads; with Bremen France\'s it goes from there by ship', () => {
    const { FRA, at, cell, start, order, give } = stage('1805');
    const { sim, w, ids } = start(HANOVER);
    expect(seaHint(w, ids, ...at(AMSTERDAM))).toMatchObject({ how: 0, marks: [] });
    expect(order(sim, ids, AMSTERDAM)).toEqual([RejectReason.NoRoute, RejectReason.NoRoute]);
    give(w, cell(BREMEN), 4, FRA);
    expect(seaHint(w, ids, ...at(AMSTERDAM)).how).toBe(1);
    expect(seaHint(w, ids, ...at(DUNKIRK)).how, 'home over land, though it has a port').toBe(0);
    expect(order(sim, ids, AMSTERDAM)).toEqual([]);
    expect(ids.map((id) => w.ports[landingOfDivision(w, id)!.port]!.name)).toEqual(['Bremen', 'Bremen']);
  });
});
