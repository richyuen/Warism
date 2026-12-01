import { describe, expect, it } from 'vitest';
import { FrontStance } from '../../src/shared/commands';
import { BACK_CELLS, BACK_DAYS, playerFronts } from '../../src/sim/ai/frontOrders';
import { decodeSections } from '../../src/sim/core/sections';
import { AiLayer, PLAYER_AI_DEFAULT } from '../../src/sim/ai/layers';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { destroyFormation } from '../../src/sim/systems/elements';
import { frontierOf, frontNeighbours } from '../../src/sim/systems/territory';
import type { World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';
import { addDivision, nationId } from '../helpers/sim1938';

// ROADMAP R282 (ADR-1213): the player's order to a front. The world of 1938 with divisions along the German-Polish border and
// no other, Poland played; only its army's AI is on (the enemy stands), so a figure is the order's.

const { w: W } = SIZE_1938;
const [GER, POL] = ['GER', 'POL'].map(nationId) as [number, number];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
const cell = (w: World, id: number): number => Math.floor(w.formations.cols.y[id]!) * W + Math.floor(w.formations.cols.x[id]!);

/** The cells of `a` beside `b`'s land. */
function line(w: World, a: number, b: number): number[] {
  const nb: number[] = [];
  return [...frontierOf(w)].filter((c) => w.cells.controller[c] === a && frontNeighbours(w, c, nb).some((k) => w.cells.controller[k] === b)).sort((x, y) => x - y);
}

/** `mine` Polish divisions along Poland's western line and `theirs` German ones opposite, at war; Germany's AI off. */
function border(mine: number, theirs: number, seed = 5): { s: Sim; ids: number[] } {
  const s = new Sim({ scenario: '1938', seed, assets: assets1938(W) });
  const w = s.world;
  w.formations.ids().forEach((id) => destroyFormation(w, id));
  w.wars.set(GER, POL, true);
  for (let n = 1; n < w.nations.highWater; n++) if (n !== POL && w.nations.has(n)) w.nations.cols.aiOff[n] = 1;
  s.command({ kind: 'setPlayer', nation: POL });
  s.command({ kind: 'setPlayerAi', layers: AiLayer.army });
  s.step(1, quiet);
  const front = line(w, POL, GER);
  const back = line(w, GER, POL);
  const along = (cells: number[], k: number, n: number): [number, number] => {
    const c = cells[Math.floor(((k + 0.5) * cells.length) / n)]!;
    return [(c % W) + 0.5, Math.floor(c / W) + 0.5];
  };
  const ids: number[] = [];
  for (let k = 0; k < mine; k++) ids.push(addDivision(w, POL, ...along(front, k, mine)));
  for (let k = 0; k < theirs; k++) addDivision(w, GER, ...along(back, k, theirs));
  return { s, ids };
}
const order = (s: Sim, stance: FrontStance): void => {
  s.command({ kind: 'setFrontOrder', nation: POL, target: GER, stance });
};
/** Marches of `ids` ordered onto land Germany holds then, over `days`, and German cells Poland took. */
function advance(s: Sim, ids: number[], days: number): { marches: number; taken: number } {
  const w = s.world;
  const c = w.formations.cols;
  const own = new Set<number>();
  for (let k = 0; k < w.cells.controller.length; k++) if (w.cells.controller[k] === GER) own.add(k);
  let marches = 0;
  const bound = new Map<number, number>();
  for (let h = 0; h < days * 24; h++) {
    s.step(1, quiet);
    for (const id of ids) {
      if (!w.formations.has(id)) continue;
      const to = c.moving[id] === 1 && c.retreat[id] === 0 ? c.targetCell[id]! : -1;
      if (to >= 0 && to !== bound.get(id) && w.cells.controller[to] === GER) marches++;
      bound.set(id, to);
    }
  }
  let taken = 0;
  for (const k of own) if (w.cells.controller[k] === POL) taken++;
  return { marches, taken };
}
/** The steps from `id` to the nearest of the line's cells of either side, along a row and a column. */
const off = (w: World, id: number): number => Math.min(...[...line(w, POL, GER), ...line(w, GER, POL)].map((c) => Math.abs((c % W) - (cell(w, id) % W)) + Math.abs(Math.floor(c / W) - Math.floor(cell(w, id) / W))));

describe('the player\'s order to a front (R282)', () => {
  it('Hold: no march onto enemy land, where the AI alone attacks', () => {
    const alone = border(16, 4);
    const free = advance(alone.s, alone.ids, 5);
    expect(free.marches, 'the AI, four to one, attacks').toBeGreaterThan(0);
    const { s, ids } = border(16, 4);
    order(s, FrontStance.hold);
    const held = advance(s, ids, 5);
    expect(held.marches).toBe(0);
    // Given to an army on the attack: from its next plan on.
    order(alone.s, FrontStance.hold);
    advance(alone.s, alone.ids, 2);
    expect(advance(alone.s, alone.ids, 3).marches, 'an attack called off').toBe(0);
    // It mans the line: within a sector of it, but for the plan's reserve.
    const live = ids.filter((id) => s.world.formations.has(id));
    expect(live.filter((id) => off(s.world, id) <= 8).length).toBeGreaterThanOrEqual(live.length * 0.75);
  });

  it('Hold in a war going on: Japan in China, every AI on, a month: no march of its is ordered onto Chinese land', () => {
    const [CHI, JAP] = ['CHI', 'JAP'].map(nationId) as [number, number];
    const run = (stance: FrontStance): number => {
      const s = new Sim({ scenario: '1938', seed: 99, assets: assets1938(W) });
      s.command({ kind: 'setPlayer', nation: JAP });
      s.command({ kind: 'setFrontOrder', nation: JAP, target: CHI, stance });
      s.step(48, quiet);
      const w = s.world;
      const c = w.formations.cols;
      const bound = new Map<number, number>();
      let n = 0;
      for (let h = 0; h < 24 * 30; h++) {
        const before = w.cells.controller.slice();
        s.step(1, quiet);
        w.formations.forEach((id) => {
          if (c.nation[id] !== JAP || w.isFleet(id) || w.isWing(id) || w.offLand(id)) return;
          // The cell's holder as the order found it: one lost in the same hour is no order onto it, nor is a retreat's end.
          const to = c.moving[id] === 1 && c.home[id] === 0 ? c.targetCell[id]! : -1;
          if (h > 0 && to >= 0 && c.retreat[id] === 0 && to !== bound.get(id) && before[to] === CHI) n++;
          bound.set(id, to);
        });
      }
      return n;
    };
    expect(run(FrontStance.auto), 'the AI alone').toBeGreaterThan(0);
    expect(run(FrontStance.hold)).toBe(0);
  });

  it('Attack: at a ratio the AI holds at', () => {
    const alone = border(8, 12);
    expect(advance(alone.s, alone.ids, 3).marches, 'the AI, two to three, holds').toBe(0);
    const { s, ids } = border(8, 12);
    order(s, FrontStance.attack);
    expect(advance(s, ids, 3).marches).toBeGreaterThan(0);
  });

  it('Pull back: every division 4 cells or more behind the line in ten days, from a fight too, and stays; Hold sends it back', () => {
    for (const theirs of [0, 6]) {
      const { s, ids } = border(10, theirs);
      s.step(24, quiet);
      order(s, FrontStance.back);
      s.step(BACK_DAYS * 24, quiet);
      const live = ids.filter((id) => s.world.formations.has(id));
      expect(live.length).toBeGreaterThan(5);
      for (const id of live) expect(off(s.world, id), `division ${id}, ${theirs} against`).toBeGreaterThanOrEqual(4);
      for (const id of live) expect(s.world.cells.controller[cell(s.world, id)]).toBe(POL);
      const was = live.map((id) => off(s.world, id));
      s.step(48, quiet);
      for (const [k, id] of live.entries()) expect(off(s.world, id)).toBeGreaterThanOrEqual(Math.min(was[k]!, 4));
      order(s, FrontStance.hold);
      s.step(BACK_DAYS * 24, quiet);
      expect(live.filter((id) => s.world.formations.has(id) && off(s.world, id) <= 5).length, 'back at the line').toBeGreaterThan(live.length / 2);
    }
    expect(BACK_CELLS).toBeGreaterThan(4);
  });

  it('saved only while there is one, loaded and stepped alike; over with the war, the nation and its own order', () => {
    const { s } = border(6, 6);
    const names = (): string[] => decodeSections(s.save()).map((x) => x.name);
    expect(names()).not.toContain('world.frontOrders');
    order(s, FrontStance.attack);
    s.step(24, quiet);
    expect(names()).toContain('world.frontOrders');
    expect([...s.world.frontOrders]).toEqual([[GER, { stance: FrontStance.attack, since: 0 }]]);
    const t = new Sim({ scenario: '1938', seed: 2, assets: assets1938(W) });
    t.load(s.save());
    expect(t.hash()).toBe(s.hash());
    s.step(72, quiet);
    t.step(72, quiet);
    expect(t.hash(), 'three days on').toBe(s.hash());
    // Its own order ends it; so does another nation played; so does the peace.
    order(s, FrontStance.auto);
    s.step(1, quiet);
    expect(s.world.frontOrders.size).toBe(0);
    order(s, FrontStance.hold);
    s.step(1, quiet);
    s.command({ kind: 'setPlayer', nation: nationId('FRA') });
    s.step(1, quiet);
    expect(s.world.frontOrders.size).toBe(0);
    t.world.wars.set(GER, POL, false);
    t.step(12, quiet);
    expect(t.world.frontOrders.size).toBe(0);
  });

  it('refused for another nation, one not at war, and a number out of range', () => {
    const { s } = border(2, 2);
    const FRA = nationId('FRA');
    s.command({ kind: 'setFrontOrder', nation: GER, target: POL, stance: FrontStance.hold });
    s.command({ kind: 'setFrontOrder', nation: POL, target: FRA, stance: FrontStance.hold });
    s.command({ kind: 'setFrontOrder', nation: POL, target: GER, stance: 4 as FrontStance });
    s.command({ kind: 'setFrontOrder', nation: POL, target: 999, stance: FrontStance.hold });
    s.step(1, quiet);
    expect(s.world.frontOrders.size).toBe(0);
  });

  it('the page is told of each front: the line, the men of both about it, the order, a place on it', () => {
    const { s, ids } = border(6, 4);
    order(s, FrontStance.hold);
    s.step(1, quiet);
    const w = s.world;
    const fronts = playerFronts(w);
    expect(fronts.map((f) => f.enemy)).toEqual([GER]);
    const f = fronts[0]!;
    expect(f.cells).toBe(line(w, POL, GER).length);
    expect(f.stance).toBe(FrontStance.hold);
    expect(f.mine).toBe(ids.reduce((t, id) => t + w.formations.cols.strength[id]!, 0));
    expect(f.theirs).toBeGreaterThan(0);
    expect(line(w, POL, GER)).toContain(Math.floor(f.y) * W + Math.floor(f.x));
    s.command({ kind: 'setPlayer', nation: 0 });
    s.step(1, quiet);
    expect(playerFronts(w)).toEqual([]);
  });

  it('no order: the plan of the nation played is as it was', () => {
    const run = (give: boolean): string => {
      const s = new Sim({ scenario: '1938', seed: 99, assets: assets1938(W) });
      s.command({ kind: 'setPlayer', nation: POL });
      s.command({ kind: 'setPlayerAi', layers: PLAYER_AI_DEFAULT });
      s.command({ kind: 'declareWar', attacker: GER, defender: POL });
      s.step(1, quiet);
      order(s, give ? FrontStance.hold : FrontStance.auto);
      s.step(1, quiet);
      order(s, FrontStance.auto);
      s.step(24 * 10, quiet);
      const c = s.world.formations.cols;
      return s.world.formations.ids().map((id) => `${id} ${c.x[id]} ${c.y[id]} ${c.strength[id]}`).join(' ; ');
    };
    expect(run(true)).toBe(run(false));
  });
});
