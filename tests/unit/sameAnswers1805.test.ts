import { describe, expect, it } from 'vitest';
import { distanceTo } from '../../src/sim/ai/fieldArmies';
import { massPoints } from '../../src/sim/ai/massing';
import { hash32, hashToUnit } from '../../src/sim/core/hash';
import { Mobility } from '../../src/sim/nav/grid';
import { findRoute, GOAL_REFUSALS } from '../../src/sim/nav/provinceGraph';
import { Sim } from '../../src/sim/sim';
import { capitalCell } from '../../src/sim/systems/capitals';
import { passageOf } from '../../src/sim/systems/movement';
import { annexNation, makePuppet, releasePuppet } from '../../src/sim/systems/puppets';
import { CONTROL_DAYS, seaControlOf } from '../../src/sim/systems/seaControl';
import { refreshBeaches, refreshStats, refreshSupplyNetwork } from '../../src/sim/systems/supply';
import { FlipCause, navOf, seaOf, type World } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';
import { id1805 as id } from '../helpers/risingInvariants';

// ROADMAP R536 (ADR-1430): what the generals, the marches and the supply keep from one hour to the next, or pass over, so that Europe's finest map keeps
// the budget of a tick. None of it changes an answer: each is asked here beside the plain way, which keeps nothing, on a world that changes at random.
// (A goal's own ground walked back: `behindWorks.test.ts`.)

const world = (): Sim => new Sim({ scenario: '1805', seed: 3, assets: loadAssets('1805', 'S'), options: { size: 'S' } });
const dice = (seed: number): ((n: number) => number) => {
  let k = 0;
  return (n) => Math.floor(hashToUnit(hash32(seed, 4711, k++)) * n);
};
/** The cells within `r` of cell `c`, on a map with edges. */
function blob(w: World, c: number, r: number): number[] {
  const { w: W, h: H } = w.cells;
  const [x0, y0] = [c % W, Math.floor(c / W)];
  const out: number[] = [];
  for (let y = Math.max(0, y0 - r); y <= Math.min(H - 1, y0 + r); y++) for (let x = Math.max(0, x0 - r); x <= Math.min(W - 1, x0 + r); x++) out.push(y * W + x);
  return out;
}

describe('the same answers as the plain way (ROADMAP R536)', () => {
  it('how far a front is: by its squares as by a walk over all its cells, on a map with edges and on one that loops', () => {
    const [w, h] = [400, 300];
    for (const loopingMap of [false, true]) {
      const map = { cells: { w, h }, settings: { loopingMap } } as unknown as World;
      expect(distanceTo(map, [])(3, 4)).toBe(Infinity);
      for (let seed = 1; seed <= 60; seed++) {
        const r = dice(seed);
        // A line that wanders, as a front does, and some cells far from it.
        let [x, y] = [r(w), r(h)];
        const cells = Array.from({ length: 1 + r(600) }, () => {
          [x, y] = [(x + r(3) + w - 1) % w, Math.min(h - 1, Math.max(0, y + r(3) - 1))];
          return y * w + x;
        });
        for (let k = r(4); k > 0; k--) cells.push(r(w * h));
        const to = distanceTo(map, cells);
        for (let k = 0; k < 40; k++) {
          const [px, py] = [r(w * 8) / 8, r(h * 8) / 8];
          let least = Infinity;
          for (const c of cells) {
            const dx = Math.abs((c % w) + 0.5 - px);
            const dy = Math.floor(c / w) + 0.5 - py;
            least = Math.min(least, (loopingMap ? Math.min(dx, w - dx) : dx) ** 2 + dy ** 2);
          }
          expect(to(px, py), `seed ${seed}, from (${px}, ${py})`).toBe(Math.sqrt(least));
        }
      }
    }
  });

  it("a march asked for again that found no way: the answer is that of a search that remembers none of it", () => {
    const w = world().world;
    const { grid, graph } = navOf(w);
    const { controller } = w.cells;
    const r = dice(5);
    const [FRA, HAB, PRE] = [id('FRA'), id('HAB'), id('PRE')];
    const land = [...controller.keys()].filter((c) => controller[c] !== 0 && grid.component[c] === grid.component[capitalCell(w, FRA)]);
    const ask = (start: number, goal: number, n: number): ReturnType<typeof findRoute> => {
      grid.barred = null;
      return findRoute(grid, graph, Mobility.foot, start, goal, passageOf(w, n));
    };
    const before = GOAL_REFUSALS.n;
    let [none, some] = [0, 0];
    for (let round = 0; round < 40; round++) {
      // Ground of the two at war, walled in by Prussia, which is neither's friend; at times with a gate.
      const middle = land[r(land.length)]!;
      const rim = blob(w, middle, 4).filter((c) => !blob(w, middle, 3).includes(c) && controller[c] !== 0);
      for (const c of blob(w, middle, 3)) if (controller[c] !== 0) w.setController(c, r(2) === 0 ? FRA : HAB, false, FlipCause.other);
      for (const c of rim) w.setController(c, PRE, false, FlipCause.other);
      if (rim.length > 0 && r(3) === 0) w.setController(rim[r(rim.length)]!, FRA, false, FlipCause.other);
      const goals = [middle, ...blob(w, middle, 3).filter((c) => controller[c] !== 0 && r(12) === 0), land[r(land.length)]!];
      for (const n of [FRA, HAB]) {
        const own = land.filter((c) => controller[c] === n);
        for (const goal of goals) {
          const start = own[r(own.length)]!;
          const quick = ask(start, goal, n);
          const was = GOAL_REFUSALS.n;
          GOAL_REFUSALS.forget();
          expect(ask(start, goal, n), `round ${round}: ${start} to ${goal}`).toEqual(quick);
          expect(GOAL_REFUSALS.n).toBe(was);
          if (quick === null) none++;
          else some++;
        }
      }
    }
    process.stderr.write(`routes: ${some} found, ${none} refused, ${GOAL_REFUSALS.n - before} of them told from the goal\n`);
    expect(Math.min(some, none)).toBeGreaterThan(40);
    expect(GOAL_REFUSALS.n - before).toBeGreaterThan(20);
  }, 60_000);

  it('the beaches, kept bloc by bloc while nothing of it changes, are those made whole; and so are the points of a border', () => {
    const s = world();
    const w = s.world;
    const { controller, owner } = w.cells;
    const nc = w.nations.cols;
    const r = dice(9);
    s.step(24);
    refreshBeaches(w);
    const alive = (): number[] => w.nations.ids().filter((n) => nc.living[n] === 1);
    const towns = w.cities.ids().map((c) => w.cities.cols.cell[c]!);
    const shore = [...controller.keys()].filter((c) => controller[c] !== 0 && blob(w, c, 1).some((k) => controller[k] === 0));
    const kinds = new Map<string, number>();
    let [kept, beached] = [0, 0];
    for (let step = 0; step < 500; step++) {
      const living = alive();
      const n = living[r(living.length)]!;
      const k = r(100);
      let kind: string;
      const take = (cells: readonly number[], too: boolean): void => {
        for (const c of cells) {
          if (controller[c] === 0) continue;
          w.setController(c, n, false, FlipCause.other);
          if (too) w.setOwner(c, n);
        }
      };
      if (k < 45) {
        kind = 'a shore';
        take(blob(w, shore[r(shore.length)]!, r(4)), r(3) === 0);
      } else if (k < 58) {
        kind = 'a town';
        take(blob(w, towns[r(towns.length)]!, r(3)), r(2) === 0);
      } else if (k < 70) {
        // Another's by right, and nobody moves: a source is lost where no cell changes hands.
        kind = 'a deed';
        const c = towns[r(towns.length)]!;
        if (controller[c] !== 0) w.setOwner(c, n);
      } else if (k < 77) {
        kind = 'a peace';
        for (let c = 0; c < owner.length; c++) if (controller[c] === n && owner[c] !== n) w.setOwner(c, n);
      } else if (k < 83) {
        kind = 'a bond';
        const m = living[r(living.length)]!;
        if (nc.overlord[n] !== 0) releasePuppet(w, n);
        else if (m !== n && nc.overlord[m] === 0) makePuppet(w, m, n, 0.5);
      } else if (k < 95) {
        // Britain and France, at war from the first day, shut each other's ways, and open them.
        kind = 'a sea';
        const sea = seaControlOf(w);
        for (let i = 0; i < 6; i++) {
          const zone = 1 + r(seaOf(w).count);
          sea.holder[zone] = [0, id('ENG'), id('FRA')][r(3)]!;
          sea.days[zone] = CONTROL_DAYS;
        }
      } else if (k < 98) {
        // A vassal's unfed shore was of its lord's bloc, and is another's now.
        kind = 'an end';
        const [vassal, m] = [living.filter((x) => nc.overlord[x] !== 0)[0], living[r(living.length)]!];
        if (vassal !== undefined && m !== vassal) annexNation(w, m, vassal);
      } else {
        kind = 'nothing';
      }
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      // At times the network is made in full, for a reason of its own.
      if (r(12) === 0) w.supplyDirty = true;
      refreshSupplyNetwork(w);
      refreshBeaches(w);
      const layer = [...w.supplyBeach];
      kept += refreshStats.kept;
      beached += refreshStats.beached;
      refreshBeaches(w, true);
      expect(layer, `step ${step}, ${kind}`).toEqual([...w.supplyBeach]);
      if (step % 50 !== 49) continue;
      // A world just loaded keeps nothing yet.
      const t = world();
      t.load(s.save());
      for (const a of alive()) for (const b of alive()) if (a !== b) expect(massPoints(w, a, b), `step ${step}: ${a} and ${b}`).toEqual(massPoints(t.world, a, b));
    }
    process.stderr.write(`beaches: ${kept} blocs' kept, ${beached} flooded; ${[...kinds].map(([a, b]) => `${a} ${b}`).join(', ')}\n`);
    for (const a of ['a shore', 'a town', 'a deed', 'a peace', 'a bond', 'a sea', 'an end', 'nothing']) expect(kinds.get(a) ?? 0, a).toBeGreaterThan(5);
    expect(beached).toBeGreaterThan(200);
    expect(kept).toBeGreaterThan(beached);
  }, 120_000);

  it("a vassal with nothing left but a shore fed over the beach, annexed: the shore is none of its lord's any more", () => {
    const w = world().world;
    const { controller, owner } = w.cells;
    const nc = w.nations.cols;
    const [OTT, SVE] = [id('OTT'), id('SVE')];
    const vassal = w.nations.ids().find((n) => nc.overlord[n] === OTT)!;
    const layer = (whole: boolean): [number, number][] => {
      refreshBeaches(w, whole);
      return [...w.supplyBeach];
    };
    refreshSupplyNetwork(w);
    const give = (c: number, n: number, o = n): void => {
      w.setController(c, n, false, FlipCause.other);
      w.setOwner(c, o);
    };
    for (let c = 0; c < controller.length; c++) if (controller[c] === vassal || owner[c] === vassal) give(c, OTT);
    // The first shore the Sultan's ships come to and his roads do not.
    const towns = new Set(w.cities.ids().map((c) => w.cities.cols.cell[c]!));
    const shore = [...controller.keys()].find((c) => {
      if (controller[c] === 0 || controller[c] === OTT || blob(w, c, 2).some((k) => towns.has(k) || controller[k] === OTT) || !blob(w, c, 1).some((k) => controller[k] === 0)) return false;
      const [holder, of] = [controller[c]!, owner[c]!];
      give(c, vassal);
      refreshSupplyNetwork(w);
      if (layer(false).some(([k, b]) => k === c && b === OTT)) return true;
      give(c, holder, of);
      return false;
    })!;
    expect(shore).toBeGreaterThan(0);
    annexNation(w, SVE, vassal);
    expect(controller[shore]).toBe(SVE);
    refreshSupplyNetwork(w);
    const kept = layer(false);
    expect(kept.some(([k, b]) => k === shore && b === OTT)).toBe(false);
    expect(kept).toEqual(layer(true));
  }, 60_000);
});
