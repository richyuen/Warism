import { describe, expect, it } from 'vitest';
import { corridorsAt } from '../../src/render/fx/corridors';
import { Sim } from '../../src/sim/sim';
import { addCorridor, CORRIDOR_HALF_WIDTH, CORRIDOR_LEN, inCorridor } from '../../src/sim/systems/majorBattles';
import type { World } from '../../src/sim/world';

// ROADMAP R286: the tooltip's corridor is the strip the sim reads, cell for cell.

/** The snapshot's rows of the world's corridors, as the worker builds them (`server.corridors`). */
function rows(world: World): Float32Array {
  const out: number[] = [];
  for (const c of world.battles.corridors) {
    if (c.untilTick <= world.tick) continue;
    out.push(c.x, c.y, c.dx, c.dy, world.atSize(CORRIDOR_LEN), world.atSize(CORRIDOR_HALF_WIDTH), c.nation, (c.untilTick - world.tick) / 24);
  }
  return new Float32Array(out);
}

describe('the corridors under a point (R286)', () => {
  it('is inCorridor of every cell about three corridors, one across the wrap; one a nation, the most days left', () => {
    const sim = new Sim({ scenario: 'toy', seed: 7 });
    const w = sim.world;
    w.settings.loopingMap = true;
    const { w: W, h: H } = w.cells;
    addCorridor(w, 1, 10.3, 12.7, 3, 1);
    addCorridor(w, 2, 1.5, H / 2, -1, -0.4);
    sim.step(24 * 3);
    addCorridor(w, 1, 12.1, 13.2, 1, -2);
    const r = rows(w);
    let inside = 0;
    for (let c = 0; c < W * H; c++) {
      const [px, py] = [(c % W) + 0.5, Math.floor(c / W) + 0.5];
      const here = corridorsAt(r, px, py, W, true);
      for (const n of [1, 2]) expect(here.some((x) => x.nation === n), `cell ${c}, nation ${n}`).toBe(inCorridor(w, n, c));
      expect(new Set(here.map((x) => x.nation)).size).toBe(here.length);
      inside += here.length;
    }
    expect(inside).toBeGreaterThan(20);
    // Where the two of nation 1 meet: the later's 10 days, not the earlier's 7.
    const both = corridorsAt(r, 12.6, 13.2, W, true).find((x) => x.nation === 1)!;
    expect(both.days).toBeCloseTo(10, 5);
    // Over: none.
    sim.step(24 * 10);
    expect(corridorsAt(rows(w), 12.6, 13.2, W, true)).toEqual([]);
  });
});
