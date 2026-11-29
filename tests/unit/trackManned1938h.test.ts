import { afterEach, describe, expect, it } from 'vitest';
import { OP_PROBE } from '../../src/sim/ai/operational';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R257a (ADR-1189; critic run 92, R92-B1). A front the historical track holds is manned along its length. Since
// R236 no way leads onto a held foe's land, and the planner still aimed its attacks there: on the Eastern Front in
// January 1944 89 of 100 Soviet orders were refused, each formation stood where the last stage had left it, and the
// allotment by threat massed each side opposite the other's stacks.

const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};

afterEach(() => {
  delete OP_PROBE.now;
  delete OP_PROBE.ask;
});

/** The cells nation `n` holds beside one of `m`'s. */
function frontOf(w: World, n: number, m: number): number[] {
  const { controller, w: W, h: H } = w.cells;
  const out: number[] = [];
  for (let c = 0; c < controller.length; c++) {
    if (controller[c] !== n) continue;
    const x = c % W;
    const y = (c - x) / W;
    if ([y > 0 ? c - W : -1, y < H - 1 ? c + W : -1, x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1].some((k) => k >= 0 && controller[k] === m)) out.push(c);
  }
  return out;
}

/** The share of `cells` with a land formation of `n`'s within `d` cells. */
function manned(w: World, cells: number[], n: number, d: number): number {
  const c = w.formations.cols;
  const W = w.cells.w;
  const ids = w.formations.ids().filter((f) => c.nation[f] === n && w.rules?.templates[c.template[f]!]?.domain === Domain.land && !w.offLand(f));
  return cells.filter((k) => ids.some((f) => Math.hypot(c.x[f]! - (k % W) - 0.5, c.y[f]! - Math.floor(k / W) - 0.5) <= d)).length / cells.length;
}

const WAR = (a: string, b: string): TimelineFile['events'][number] => ({ date: '1938-01-01', kind: 'war', attackers: [a], defenders: [b] });
const HOLD = (a: string, b: string): TimelineFile['events'][number] => ({ date: '1938-01-01', hour: 1, kind: 'hold', sides: [[a], [b]], until: '1939-01-01' });

describe('a front the historical track holds (ROADMAP R257a)', () => {
  // Germany and Poland 79 and 80 cells long, the Soviet Union and Poland 60 and 59. Before, within 4 cells and 2 on day 60:
  // Germany 46 and 38 %, Poland 53 and 38 %; the Soviet Union 55 and 47 %, Poland 61 and 49 %; 131 and 233 orders given
  // from day 30 to day 60.
  for (const [a, b] of [['GER', 'POL'], ['SOV', 'POL']] as const) {
    it(`${a} and ${b}: each side mans it along its length, and then stands`, () => {
      const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(SIZE_1938.w) }, { events: [WAR(a, b), HOLD(a, b)] });
      const w = sim.world;
      sim.step(3, quiet);
      expect(w.holdsPlan(id(a), id(b))).toBe(true);
      let onto = 0;
      let asks = 0;
      OP_PROBE.now = () => 0;
      OP_PROBE.ask = (q) => {
        const n = w.formations.cols.nation[q.id]!;
        if (n !== id(a) && n !== id(b)) return;
        asks++;
        const h = w.cells.controller[q.to]!;
        if (h === (n === id(a) ? id(b) : id(a))) onto++;
      };
      sim.step(24 * 30 - 3, quiet);
      asks = 0;
      sim.step(24 * 30, quiet);
      for (const [n, m] of [[a, b], [b, a]] as const) {
        const cells = frontOf(w, id(n), id(m));
        expect(manned(w, cells, id(n), 4), `${n}: within 4 cells`).toBeGreaterThanOrEqual(0.9);
        expect(manned(w, cells, id(n), 2), `${n}: within 2 cells`).toBeGreaterThanOrEqual(0.75);
      }
      expect(onto, 'orders onto the held foe\'s land').toBe(0);
      expect(asks, 'orders from day 30 to day 60').toBeLessThanOrEqual(10);
    }, 600_000);
  }
});
