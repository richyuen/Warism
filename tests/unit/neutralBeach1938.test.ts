import { describe, expect, it } from 'vitest';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { landingOf, orderLanding, transportRoom } from '../../src/sim/systems/amphibious';
import { foreignTo } from '../../src/sim/systems/movement';
import { declareWar } from '../../src/sim/systems/war';
import { portSeaOf, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';
import { addDivision, nationId } from '../helpers/sim1938';

// ROADMAP R269 (critic run 94's R94-N1). A landing of the AI's for the Congo was set down on Portugal's bank of the river, the land
// nearest its water, and 20 German divisions stood there for a year, ordered onto the far bank, beside no cell of their side: the front
// there never took it. Now no landing is for a neutral's beach, and a march at such a step ends.

const { w: W, h: H } = SIZE_1938;
const [GER, BEL, NED, SWE, FIN, SWI] = ['GER', 'BEL', 'NED', 'SWE', 'FIN', 'SWI'].map(nationId) as [number, number, number, number, number, number];
const cell = (lon: number, lat: number): number => {
  const [x, y] = cellOf(lon, lat, W, H);
  return Math.floor(y) * W + Math.floor(x);
};
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};

/** Germany at war with Belgium, the AI off, and a place of Belgium's whose nearest landing is the Netherlands' (Antwerp's), with one of its own in reach. */
function antwerp(seed: number): { sim: Sim; w: World; target: number } {
  const sim = new Sim({ scenario: '1938', seed, assets: assets1938(W) });
  const w = sim.world;
  w.settings.aiEnabled = false;
  expect(declareWar(w, GER, BEL, true)).not.toBeNull();
  const { controller } = w.cells;
  let target = -1;
  for (let c = 0; c < W * H && target < 0; c++) {
    if (controller[c] !== BEL) continue;
    const to = landingOf(w, c);
    if (to && controller[to.land] === NED && (landingOf(w, c, GER)?.land ?? c) !== c) target = c;
  }
  expect(target, "a place of Belgium's by a Dutch beach").toBeGreaterThanOrEqual(0);
  expect(foreignTo(w, GER, NED)).toBe(true);
  return { sim, w, target };
}

/** A German division of the AI's aboard its transports, at the water of its landing for `target`. */
function aboard(w: World, target: number): { id: number; fleet: number } {
  const c = w.formations.cols;
  const sea = portSeaOf(w);
  const port = w.ports.findIndex((p, i) => w.cells.controller[p.cell] === GER && sea[i]! >= 0);
  let fleet = 0;
  w.formations.forEach((f) => {
    if (fleet === 0 && w.isFleet(f) && c.nation[f] === GER && transportRoom(w, f) >= 20_000) fleet = f;
  });
  expect(fleet).toBeGreaterThan(0);
  [c.x[fleet], c.y[fleet]] = [(sea[port]! % W) + 0.5, Math.floor(sea[port]! / W) + 0.5];
  c.moving[fleet] = 0;
  const p = w.ports[port]!.cell;
  const id = addDivision(w, GER, (p % W) + 0.5, Math.floor(p / W) + 0.5);
  expect(orderLanding(w, id, (target % W) + 0.5, Math.floor(target / W) + 0.5, fleet)).toBe(true);
  const e = w.embarked.get(id)!;
  [c.x[fleet], c.y[fleet]] = [(e.water % W) + 0.5, Math.floor(e.water / W) + 0.5];
  c.moving[fleet] = 0;
  w.paths.delete(fleet);
  return { id, fleet };
}

describe("no landing is for a neutral's beach (ROADMAP R269)", () => {
  for (const seed of [1, 99]) {
    it(`seed ${seed}: one for Belgium is on no Dutch beach`, () => {
      const { w, target } = antwerp(seed);
      const to = landingOf(w, target, GER);
      if (to) expect(foreignTo(w, GER, w.cells.controller[to.land]!)).toBe(false);
      // Every place of Belgium's a landing reaches.
      let of = 0;
      for (let c = 0; c < W * H; c++) {
        if (w.cells.controller[c] !== BEL) continue;
        const l = landingOf(w, c, GER);
        if (!l) continue;
        of++;
        expect(foreignTo(w, GER, w.cells.controller[l.land]!), `for ${c}`).toBe(false);
      }
      expect(of).toBeGreaterThan(0);
    });

    it(`seed ${seed}: the AI's order goes by it: ashore on no neutral's land`, () => {
      const { sim, w, target } = antwerp(seed);
      const { id } = aboard(w, target);
      sim.step(2, quiet);
      expect(w.embarked.has(id), 'ashore').toBe(false);
      const c = w.formations.cols;
      expect(foreignTo(w, GER, w.cells.controller[Math.floor(c.y[id]!) * W + Math.floor(c.x[id]!)]!)).toBe(false);
    });

    it(`seed ${seed}: the beach a neutral's since it sailed: the next, to the target's own cell`, () => {
      for (const all of [false, true]) {
        const { sim, w, target } = antwerp(seed);
        const { id } = aboard(w, target);
        const { controller } = w.cells;
        const first = w.embarked.get(id)!.land;
        if (all) for (let c = 0; c < W * H; c++) if (c !== target && controller[c] !== GER && controller[c] !== 0) w.setController(c, SWI);
        w.setController(first, SWI);
        sim.step(1, quiet);
        expect(w.embarked.has(id), 'ashore').toBe(false);
        const c = w.formations.cols;
        const at = Math.floor(c.y[id]!) * W + Math.floor(c.x[id]!);
        if (all) expect(at).toBe(target);
        else expect(at).not.toBe(first);
      }
    });
  }
});

describe('a march on a neutral ground that no front opens ends (ROADMAP R269)', () => {
  for (const seed of [1, 99]) {
    for (const beside of [false, true]) {
      it(`seed ${seed}: at a step onto a foe's cell ${beside ? 'beside its own side it waits' : 'with none of its side beside it goes home'}`, () => {
        const sim = new Sim({ scenario: '1938', seed, assets: assets1938(W) });
        const w = sim.world;
        w.settings.aiEnabled = false;
        expect(declareWar(w, GER, FIN, true)).not.toBeNull();
        const { controller } = w.cells;
        // The Swedish cell and the Finnish one east of it, by Tornio.
        let at = -1;
        for (let c = cell(24, 67) - 60; c < W * H && at < 0; c++) if (controller[c] === SWE && controller[c + 1] === FIN && controller[c + 2] === FIN) at = c;
        expect(at).toBeGreaterThanOrEqual(0);
        if (beside) w.setController(at + 1 - W, GER);
        const id = addDivision(w, GER, (at % W) + 0.5, Math.floor(at / W) + 0.5);
        const c = w.formations.cols;
        w.paths.set(id, Int32Array.of(at, at + 1, at + 2));
        c.pathStep[id] = 0;
        c.originCell[id] = at;
        // Bound for its own fed land past the foe's (94031: for Danzig, by way of Finland), as far as it will never come.
        c.targetCell[id] = seed === 99 ? cell(13.4, 52.5) : at + 2;
        c.moving[id] = 1;
        // The day's first hour asks.
        sim.step(26, quiet);
        const here = Math.floor(c.y[id]!) * W + Math.floor(c.x[id]!);
        // With a cell of its own beside it, left to its march (by then over the cell, or waiting for it).
        if (beside) expect([c.home[id], controller[here] === GER || here === at]).toEqual([0, true]);
        else expect(c.home[id] !== 0 || controller[here] === GER, 'on its way home, or there').toBe(true);
      });
    }
  }
});
