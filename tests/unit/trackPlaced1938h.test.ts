import { expect, it } from 'vitest';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { kmPerCell } from '../../src/sim/data/projection';
import { neighbours4 } from '../../src/sim/nav/grid';
import { BorderAct, Domain, NOWHERE, type World } from '../../src/sim/world';
import { advancing } from '../../src/worker/advancing';
import { assets1938 } from '../helpers/earth';

// ROADMAP R265c (ADR-1195): a frozen front is a closed border. Formations placed by hand on each side of it, the AI on
// (a planner of its own for each): those of the two nations that hold it, a guest's (an ally's of the war, free against
// the foe elsewhere) and a stranger's (a nation in no war; its march home, over any ground but an enemy's, ADR-169, is its own) do not cross it, shoot over it, plan over it or take land
// over it, in no hour of ten days.

const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
type Event = TimelineFile['events'][number];
/** A front: the nations either side of it (its hold between them alone), a guest of the second side's, a stranger. */
const FRONTS = [
  { name: "Germany's with Poland", a: 'GER', b: 'POL', guest: 'CZS', stranger: 'SWE' },
  { name: "the Soviet Union's with Poland", a: 'SOV', b: 'POL', guest: 'ROM', stranger: 'HUN' },
];

for (const front of FRONTS) {
  for (const seed of [SEED_1938H, 7]) {
    it(`${front.name}, seed ${seed}: nobody crosses, shoots, plans or takes over the held border, its own nations', a guest's or a stranger's`, () => {
      const [A, B, G, S] = [front.a, front.b, front.guest, front.stranger].map(id) as [number, number, number, number];
      const events: Event[] = [
        { date: '1938-01-01', kind: 'war', attackers: [front.a], defenders: [front.b, front.guest] },
        { date: '1938-01-01', hour: 1, kind: 'hold', sides: [[front.a], [front.b]], until: '1939-01-01' },
      ];
      const sim = new Sim({ scenario: '1938h', seed, assets: assets1938(SIZE_1938.w) }, { events });
      sim.step(3, quiet);
      const w = sim.world;
      const c = w.formations.cols;
      const { w: W, h: H, controller } = w.cells;
      expect([w.holds(A, B), w.holds(A, G), w.wars.atWar(A, G), w.wars.atWar(S, A)]).toEqual([true, false, true, false]);
      // Borders apart by 12 cells, the first in the grid's order, no third nation's cell beside them.
      const sites: [number, number][] = [];
      const nb: number[] = [];
      for (let p = 0; p < W * H && sites.length < 4; p++) {
        if (controller[p] !== B || w.cells.terrain[p] === undefined) continue;
        const q = neighbours4(p, W, H, w.settings.loopingMap, nb).find((k) => controller[k] === A);
        if (q === undefined || neighbours4(p, W, H, w.settings.loopingMap, []).some((k) => controller[k] !== A && controller[k] !== B)) continue;
        if (sites.some(([o]) => Math.hypot((o % W) - (p % W), Math.floor(o / W) - Math.floor(p / W)) < 12)) continue;
        sites.push([p, q]);
      }
      expect(sites.length).toBeGreaterThanOrEqual(2);
      const land = new Map<number, number[]>();
      w.formations.forEach((f) => {
        if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
        const list = land.get(c.nation[f]!) ?? [];
        list.push(f);
        land.set(c.nation[f]!, list);
      });
      const put = (f: number, cell: number): number => {
        c.x[f] = (cell % W) + 0.5;
        c.y[f] = Math.floor(cell / W) + 0.5;
        c.moving[f] = 0;
        c.home[f] = 0;
        w.paths.delete(f);
        return f;
      };
      const take = (n: number): number => {
        const f = land.get(n)?.shift();
        expect(f, TAGS_1938H[n - 1]).toBeDefined();
        return f!;
      };
      // At each place: the foe's formation on its side; on the other, in turn, the holder's own, a guest's, a stranger's.
      const km = kmPerCell(W);
      const placed: { f: number }[] = [];
      sites.slice(0, 3).forEach(([p, q], i) => {
        placed.push({ f: put(take(A), q) });
        placed.push({ f: put(take([B, G, S][i % 3]!), p) });
      });
      for (const n of [A, B]) expect(w.closed(n, NOWHERE, n === A ? B : A, NOWHERE, BorderAct.plan)).toBe(true);
      const cellOf = (f: number): number => Math.floor(c.y[f]!) * W + (((Math.floor(c.x[f]!) % W) + W) % W);
      const side = (n: number): number => (n === A ? A : n === B || n === G ? B : 0);
      const start = new Map(placed.map(({ f }) => [f, c.nation[f]!] as const));
      const before = Uint16Array.from(controller);
      const borders = new Set<number>();
      for (let p = 0; p < W * H; p++) if ((before[p] === A && neighbours4(p, W, H, w.settings.loopingMap, nb).some((k) => before[k] === B)) || (before[p] === B && neighbours4(p, W, H, w.settings.loopingMap, nb).some((k) => before[k] === A))) borders.add(p);
      for (let h = 0; h < 240; h++) {
        sim.step(1, quiet);
        for (const p of borders) if (before[p] === A || before[p] === B) expect([A, B].includes(controller[p]!) ? controller[p] : before[p], `hour ${h}: border cell ${p}`).toBe(before[p]);
        for (const { f } of placed) {
          if (!w.formations.has(f)) continue;
          const n = start.get(f)!;
          const holder = controller[cellOf(f)]!;
          if (side(n) === A) expect(holder, `hour ${h}: ${f} of ${TAGS_1938H[n - 1]} crossed`).not.toBe(B);
          else if (side(n) === B) expect(holder, `hour ${h}: ${f} of ${TAGS_1938H[n - 1]} crossed`).not.toBe(A);
          // A way of its own over the border, from the one side's cell to the other's.
          const path = c.moving[f] === 1 && n !== S ? w.paths.get(f) : undefined;
          if (!path) continue;
          for (let i = Math.max(1, c.pathStep[f]! + 1); i < path.length; i++) {
            const step = [controller[path[i - 1]!]!, controller[path[i]!]!];
            expect(step[0] === A ? step[1] === B : step[0] === B && step[1] === A, `hour ${h}: ${f} of ${TAGS_1938H[n - 1]} has a way over the border`).toBe(false);
          }
        }
        if (h % 24 === 0) {
          const nations = new Set([A, B, G, S]);
          const ids = placed.map(({ f }) => f).filter((f) => w.formations.has(f) && nations.has(c.nation[f]!));
          for (const [f, cell] of advancing(w, ids, km)) expect(side(controller[cell]!) !== 0 && borders.has(cell) && side(c.nation[f]!) !== side(controller[cell]!) && (controller[cell] === A || controller[cell] === B), `hour ${h}: ${f} advances over the border`).toBe(false);
        }
      }
      // Nobody in the front's two nations fought over it (a guest may fight at its own, free border).
      for (const { f } of placed) if (w.formations.has(f) && (c.nation[f] === B || c.nation[f] === S)) expect(c.engaged[f]).toBe(0);
    }, 300_000);
  }
}
