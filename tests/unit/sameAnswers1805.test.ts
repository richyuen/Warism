import { describe, expect, it } from 'vitest';
import { FrontStance } from '../../src/shared/commands';
import { Terrain } from '../../src/shared/terrain';
import { distanceTo, massesOf, mightOf, PLAN_PROBE, planArmies } from '../../src/sim/ai/fieldArmies';
import { massPoints } from '../../src/sim/ai/massing';
import { hash32, hashToUnit } from '../../src/sim/core/hash';
import { findPath, makeNavGrid, MIN_COST, Mobility, MOVE_COST, octileKm, stepKm, type MobilityId, type NavGrid, type Passage } from '../../src/sim/nav/grid';
import { piecesOf } from '../../src/sim/nav/pieces';
import { findRoute, GOAL_REFUSALS } from '../../src/sim/nav/provinceGraph';
import { worksAt } from '../../src/sim/fortresses';
import { Sim } from '../../src/sim/sim';
import { RULES_1805 } from '../../src/sim/scenario1805';
import { capitalCell } from '../../src/sim/systems/capitals';
import { keepSums, landSums, monthlyAccounts, runEconomyMonth } from '../../src/sim/systems/economy';
import { passageOf } from '../../src/sim/systems/movement';
import { annexNation, makePuppet, releasePuppet } from '../../src/sim/systems/puppets';
import { CONTROL_DAYS, seaControlOf } from '../../src/sim/systems/seaControl';
import { refreshBeaches, refreshStats, refreshSupplyNetwork } from '../../src/sim/systems/supply';
import { frontierOf } from '../../src/sim/systems/territory';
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

/** The search of `findPath` as its rule has it: of the open cells always the one with the least cost and bound, of two alike the one put there first; a closed cell is done with. `walls`: cells nobody walks on. */
function plainWay(g: NavGrid, mobility: MobilityId, start: number, goal: number, on: (c: number) => boolean, pass: Passage, weight: number, walls: ReadonlySet<number>): { way: { cells: number[]; cost: number } | null; closed: number[] } {
  const { w, h, terrain, wrapX } = g;
  const { ok, holder, borders } = pass;
  const cost = (c: number): number => (walls.has(c) || !on(c) ? Infinity : MOVE_COST[mobility]![terrain[c]!]!);
  const closed: number[] = [];
  if (cost(start) === Infinity || cost(goal) === Infinity || g.component[start] !== g.component[goal] || (ok[holder[goal]!] !== 1 && holder[goal] !== holder[start])) return { way: null, closed };
  const bound = (c: number): number => octileKm(g, c, goal) * MIN_COST[mobility]! * weight;
  const spent = new Map([[start, 0]]);
  const came = new Map<number, number>();
  const done = new Set<number>();
  const open = [{ key: bound(start), cell: start }];
  while (open.length > 0) {
    // (The list is in the order they were put there.)
    let least = 0;
    for (let i = 1; i < open.length; i++) if (open[i]!.key < open[least]!.key) least = i;
    const c = open.splice(least, 1)[0]!.cell;
    if (c === goal) {
      const cells = [goal];
      while (cells[0] !== start) cells.unshift(came.get(cells[0]!)!);
      return { way: { cells, cost: spent.get(goal)! }, closed };
    }
    if (done.has(c)) continue;
    done.add(c);
    closed.push(c);
    const [cx, cy] = [c % w, Math.floor(c / w)];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const y = cy + dy;
      let x = cx + dx;
      if (y < 0 || y >= h || ((x < 0 || x >= w) && !wrapX)) continue;
      x = (x + w) % w;
      const n = y * w + x;
      if (done.has(n) || cost(n) === Infinity) continue;
      if (dx !== 0 && dy !== 0 && (cost(cy * w + x) === Infinity || cost(y * w + cx) === Infinity)) continue;
      if (ok[holder[n]!] !== 1 && holder[n] !== holder[c]) continue;
      if (borders?.[holder[c]! * ok.length + holder[n]!] === 1) continue;
      const t = spent.get(c)! + stepKm(g, Math.min(cy, y), dx, dy) * cost(n);
      if (t < (spent.get(n) ?? Infinity)) {
        spent.set(n, t);
        came.set(n, c);
        open.push({ key: t + bound(n), cell: n });
      }
    }
  }
  return { way: null, closed };
}

describe('the same answers as the plain way (ROADMAP R536, R552)', () => {
  it('a way over the cells: by the queue that holds each cell once as by a plain list, in a corridor, by the holders, their closed borders and closed works, and over the seam', () => {
    const tally = { found: 0, none: 0, round: 0, through: 0, seam: 0 };
    for (let seed = 1; seed <= 500; seed++) {
      const r = dice(10_000 + seed);
      const [w, h] = [40, 24];
      const terrain = new Uint8Array(w * h).fill(Terrain.Plains);
      const holder = new Uint16Array(w * h).fill(1);
      const at = new Uint8Array(w * h);
      const patch = (most: number, set: (c: number) => void): void => {
        const [x0, y0, a, b] = [r(w), r(h), r(most), r(most)];
        for (let y = y0; y <= Math.min(h - 1, y0 + b); y++) for (let x = x0; x <= x0 + a; x++) set(y * w + (x % w));
      };
      for (let k = 0; k < 40; k++) {
        const kind = [Terrain.Water, Terrain.Forest, Terrain.Mountains, Terrain.Plains, Terrain.Forest][r(5)]!;
        patch(6, (c) => (terrain[c] = kind));
      }
      for (let k = 0; k < 9; k++) {
        const n = r(5);
        patch(12, (c) => (holder[c] = n));
      }
      for (let k = 1; k <= 3; k++) patch(5, (c) => (at[c] = k));
      // At times two closed holder's bars from side to side, with a gap in one that works stand over.
      const bars = r(2) === 0;
      const gap = r(h);
      for (const x of bars ? [9, 29] : []) for (let y = 0; y < h; y++) if (x === 29 || Math.abs(y - gap) > 1) holder[y * w + x] = 2;
      for (let x = 8; x <= 10 && bars; x++) for (let y = Math.max(0, gap - 2); y <= Math.min(h - 1, gap + 2); y++) at[y * w + x] = 1;
      const g = makeNavGrid(terrain, w, h, r(2) === 0);
      const ok = Uint8Array.from([1, 1, bars ? 0 : r(2), r(3) > 0 ? 1 : 0, 1]);
      const borders = r(3) === 0 ? Uint8Array.from({ length: 25 }, () => (r(6) === 0 ? 1 : 0)) : undefined;
      const pass: Passage = { ok, holder, ...(borders ? { borders } : {}) };
      const bits = new Uint8Array((w * h) / 8);
      for (let c = 0; c < w * h; c++) if (at[c] !== 0) bits[c >> 3]! |= 1 << (c & 7);
      const shut = new Set([1, 2, 3].filter(() => r(3) > 0));
      // The corridor: blocks of eight by eight cells, most of them on.
      const nodeOf = Uint32Array.from({ length: w * h }, (_, c) => Math.floor(Math.floor(c / w) / 8) * 5 + Math.floor((c % w) / 8));
      const on = Uint8Array.from({ length: 15 }, () => (r(8) === 0 ? 0 : 1));
      const mobility = [Mobility.foot, Mobility.motor, Mobility.tracked][r(3)]!;
      const land = [...terrain.keys()].filter((c) => terrain[c] !== Terrain.Water);
      for (let k = 0; k < 6; k++) {
        const [start, goal] = [land[r(land.length)]!, land[r(land.length)]!];
        const weight = [1, 1, 1.5][r(3)]!;
        const inIt = r(2) === 0 ? undefined : { nodeOf, on };
        const open = (c: number): boolean => inIt === undefined || on[nodeOf[c]!] === 1;
        const said = `seed ${seed}, ${start} to ${goal}`;
        // By the holders alone: the way, its cost and every cell looked at, in their order.
        const seen: number[] = [];
        const plain = plainWay(g, mobility, start, goal, open, pass, weight, new Set());
        expect(findPath(g, mobility, start, goal, inIt, pass, weight, seen), said).toEqual(plain.way);
        expect(seen, said).toEqual(plain.closed);
        // Off closed works, but those it begins or ends in; and through them where nothing leads round.
        const walls = new Set([...at.keys()].filter((c) => at[c] !== 0 && shut.has(at[c]!) && at[c] !== at[start] && at[c] !== at[goal]));
        const round = plainWay(g, mobility, start, goal, open, pass, weight, walls).way;
        const way = findPath(g, mobility, start, goal, inIt, { ...pass, works: { bits, of: (c) => at[c]!, shut } }, weight);
        expect(way, `${said}, with works`).toEqual(round ?? plain.way);
        if (way === null) tally.none++;
        else tally.found++;
        if (round && walls.size > 0) tally.round++;
        if (!round && way) tally.through++;
        if (way?.cells.some((c, i) => i > 0 && Math.abs((c % w) - (way.cells[i - 1]! % w)) > 1)) tally.seam++;
      }
    }
    process.stderr.write(`ways: ${JSON.stringify(tally)}\n`);
    for (const [k, n] of Object.entries(tally)) expect(n, k).toBeGreaterThan(50);
  });

  it('how far a front is: by its squares as by a walk over all its cells, on a map with edges and on one that loops', () => {
    const [w, h] = [400, 300];
    for (const loopingMap of [false, true]) {
      const map = { cells: { w, h }, settings: { loopingMap } } as unknown as World;
      expect(distanceTo(map, []).to(3, 4)).toBe(Infinity);
      expect(distanceTo(map, []).within(3, 4, 1e9)).toBe(false);
      for (let seed = 1; seed <= 60; seed++) {
        const r = dice(seed);
        // A line that wanders, as a front does, and some cells far from it.
        let [x, y] = [r(w), r(h)];
        const cells = Array.from({ length: 1 + r(600) }, () => {
          [x, y] = [(x + r(3) + w - 1) % w, Math.min(h - 1, Math.max(0, y + r(3) - 1))];
          return y * w + x;
        });
        for (let k = r(4); k > 0; k--) cells.push(r(w * h));
        const near = distanceTo(map, cells);
        for (let k = 0; k < 40; k++) {
          const [px, py] = [r(w * 8) / 8, r(h * 8) / 8];
          let least = Infinity;
          for (const c of cells) {
            const dx = Math.abs((c % w) + 0.5 - px);
            const dy = Math.floor(c / w) + 0.5 - py;
            least = Math.min(least, (loopingMap ? Math.min(dx, w - dx) : dx) ** 2 + dy ** 2);
          }
          const far = Math.sqrt(least);
          expect(near.to(px, py), `seed ${seed}, from (${px}, ${py})`).toBe(far);
          // And whether it is within a reach: at the distance itself, and a hair to each side of it.
          for (const reach of [far, far * (1 + 1e-9), far * (1 - 1e-9), r(200) / 4]) expect(near.within(px, py, reach), `seed ${seed}, from (${px}, ${py}) within ${reach}`).toBe(far <= reach);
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

  /** The armies of a world of wars thrown about one another, over land that changes hands, in every state an order finds them in. */
  function disturb(w: World, r: (n: number) => number): void {
    const f = w.formations.cols;
    const { w: W, h: H, controller } = w.cells;
    const { component } = navOf(w).grid;
    const living = w.nations.ids().filter((n) => w.nations.cols.living[n] === 1);
    // One great war for those there are, or beside them, so that many plan by what one of their side has worked out.
    if (r(4) > 0) for (const war of [...w.wars.list]) w.wars.end(war);
    const some = living.filter(() => r(3) > 0);
    const [a, d] = [some.filter((_, k) => k % 2 === 0), some.filter((_, k) => k % 2 === 1)];
    if (!a.some((x) => d.some((y) => w.wars.atWar(x, y) || w.wars.sameSide(x, y)))) w.wars.start(a, d, w.tick);
    // And at times some of two alone: then one of a side has an enemy the others have not.
    for (let k = r(2) * r(8); k > 0; k--) {
      const [a, b] = [living[r(living.length)]!, living[r(living.length)]!];
      if (a !== b && !w.wars.atWar(a, b) && !w.wars.sameSide(a, b)) w.wars.start([a], [b], w.tick);
    }
    const fighting = [...w.wars.nations()].sort((a, b) => a - b);
    for (let k = 10 + r(20); k > 0; k--) {
      const front = [...frontierOf(w)];
      const n = fighting[r(fighting.length)]!;
      for (const c of blob(w, r(3) > 0 && front.length > 0 ? front[r(front.length)]! : r(W * H), r(4))) if (controller[c] !== 0) w.setController(c, n, false, FlipCause.other);
    }
    const front = [...frontierOf(w)];
    // In some worlds the front is full of them, and a general has enemies enough to go for; in others it is all but empty, and he goes for land.
    const crowd = [2, 5, 15][r(3)]!;
    for (const id of w.formations.ids()) {
      if (w.offLand(id)) continue;
      const c = front[r(front.length)]!;
      const [x, y] = [(c % W) + r(80) / 8 - 5, Math.floor(c / W) + r(80) / 8 - 5];
      if (fighting.includes(f.nation[id]!) && r(crowd) === 0 && x >= 0 && y >= 0 && x < W && y < H && component[Math.floor(y) * W + Math.floor(x)] !== 0) {
        [f.x[id], f.y[id], f.moving[id]] = [x, y, 0];
        w.paths.delete(id);
      }
      f.org[id] = r(9) / 8;
      f.retreat[id] = r(12) === 0 ? 1 + r(72) : 0;
      f.engaged[id] = r(9) === 0 ? 1 : 0;
    }
    // Some of them the player's, under orders to its fronts.
    w.frontOrders.clear();
    w.settings.player = r(2) === 0 ? fighting[r(fighting.length)]! : 0;
    for (const m of fighting) if (w.settings.player !== 0 && w.wars.atWar(w.settings.player, m) && r(3) > 0) w.frontOrders.set(m, { stance: [FrontStance.attack, FrontStance.hold, FrontStance.back][r(3)]!, since: Math.floor(w.tick / 24) - r(12) });
  }

  /** Told of each plan as it is made: that what the plans go by of every formation is what the world has of it, by its own cell. */
  const readsTheWorld = (w: World, said: string): NonNullable<typeof PLAN_PROBE.after> => (field) => {
    const f = w.formations.cols;
    const { grid, graph } = navOf(w);
    // Each reader of the pieces numbers them in the order it is asked for them: two tell the same if to each number of the one's there is one of the other's, and back.
    const grounds = [...field.grounds].map(([pass, { piece }]) => ({ piece, anew: piecesOf(grid, graph, pass), there: new Map([[-1, -1]]), back: new Map([[-1, -1]]) }));
    const alike = (id: number, c: number): boolean =>
      grounds.every(({ piece, anew, there, back }) => {
        const [a, b] = [piece[id]!, anew(c)];
        if (!there.has(a) && !back.has(b)) [there, back].forEach((m, k) => m.set(k === 0 ? a : b, k === 0 ? b : a));
        return there.get(a) === b && back.get(b) === a;
      });
    const wrong = [...field.land.values()].flat().filter((id) => {
      const c = Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!);
      return field.cell[id] !== c || field.isle[id] !== grid.component[c] || field.might[id] !== mightOf(w, id) || field.works[id] !== worksAt(w, c) || !alike(id, c);
    });
    expect(wrong, said).toEqual([]);
  };

  it("the marches of all who plan in an hour, by what is worked out once for all of them, are those of each by itself; and the armies are the same with their cells and might at hand", () => {
    const [one, other] = [world(), world()];
    one.step(24);
    const start = one.save();
    const f = (): World['formations']['cols'] => one.world.formations.cols;
    let [orders, plans, armies] = [0, 0, 0];
    const again = { fronts: 0, goals: 0, armies: 0 };
    for (let round = 0; round < 200; round++) {
      const r = dice(20_000 + round);
      one.load(start);
      disturb(one.world, r);
      one.world.tick += 6 * (4 - (one.world.tick % 24) / 6 + r(4));
      other.load(one.save());
      const w = one.world;
      const ids = w.formations.ids().filter((id) => !w.offLand(id));
      const cell = new Int32Array(w.formations.highWater);
      const might = new Float64Array(w.formations.highWater);
      for (const id of ids) [cell[id], might[id]] = [Math.floor(f().y[id]!) * w.cells.w + Math.floor(f().x[id]!), mightOf(w, id)];
      const some = ids.filter(() => r(3) > 0);
      const masses = massesOf(w, some, undefined, { cell, might });
      expect(masses, `round ${round}`).toEqual(massesOf(w, some));
      armies += masses.length;
      const before = ids.map((id) => `${f().targetCell[id]} ${f().moving[id]}`);
      PLAN_PROBE.again = (kept, anew) => {
        const said = `round ${round}`;
        if ('to' in kept && 'to' in anew) {
          again.fronts++;
          expect([kept.empty, kept.lost()], said).toEqual([anew.empty, anew.lost()]);
          for (let k = 0; k < 20; k++) {
            const [x, y] = [r(w.cells.w * 8) / 8, r(w.cells.h * 8) / 8];
            expect(kept.to(x, y), said).toBe(anew.to(x, y));
          }
          return;
        }
        again['seats' in kept ? 'goals' : 'armies']++;
        expect(kept, said).toEqual(anew);
      };
      PLAN_PROBE.after = readsTheWorld(w, `round ${round}`);
      try {
        planArmies(w);
        delete PLAN_PROBE.after;
        PLAN_PROBE.alone = true;
        planArmies(other.world);
      } finally {
        PLAN_PROBE.alone = false;
        delete PLAN_PROBE.again;
        delete PLAN_PROBE.after;
      }
      expect(one.hash(), `round ${round}`).toBe(other.hash());
      const now = ids.filter((id, i) => `${f().targetCell[id]} ${f().moving[id]}` !== before[i]).length;
      orders += now;
      if (now > 0) plans++;
    }
    process.stderr.write(`plans: ${plans} with orders, ${orders} orders; ${armies} armies; had of another's plan: ${JSON.stringify(again)}\n`);
    for (const [what, n] of Object.entries(again)) expect(n, what).toBeGreaterThan(50);
    expect(plans).toBeGreaterThan(100);
    expect(orders).toBeGreaterThan(1000);
  }, 120_000);

  it('one that an order puts aboard at once stands no more where it stood for who plans after it in that hour', () => {
    // The French have all Ireland but Cork, where a British division stands by its transports, told to fall back; and the British have Brittany, the nearest line behind a front.
    const [one, other] = [world(), world()];
    const w = one.world;
    const [ENG, FRA] = [id('ENG'), id('FRA')];
    const { w: W, controller } = w.cells;
    const { component } = navOf(w).grid;
    const f = w.formations.cols;
    const port = (name: string): number => w.ports.find((p) => p.name === name)!.cell;
    const [cork, brest] = [port('Cork'), port('Brest')];
    for (const war of [...w.wars.list]) w.wars.end(war);
    w.wars.start([ENG], [FRA], w.tick);
    for (let c = 0; c < component.length; c++) if (component[c] === component[cork] && controller[c] !== 0) w.setController(c, FRA, false, FlipCause.other);
    for (const [at, r] of [[cork, 0], [brest, 6]] as const) for (const c of blob(w, at, r)) if (controller[c] !== 0 && component[c] === component[at]) w.setController(c, ENG, false, FlipCause.other);
    const army = (n: number): number[] => w.formations.ids().filter((k) => f.nation[k] === n && !w.offLand(k) && w.rules!.templates[f.template[k]!]!.id === 'line_division');
    w.playerOrders.clear();
    const put = (k: number, c: number): void => void ([f.x[k], f.y[k], f.moving[k], f.org[k]] = [(c % W) + 0.5, Math.floor(c / W) + 0.5, 0, 1]);
    const division = army(ENG)[0]!;
    put(division, cork);
    const inland = blob(w, cork, 4).filter((c) => controller[c] === FRA && component[c] === component[cork]);
    const french = army(FRA).slice(0, 6);
    french.forEach((k, i) => put(k, inland[(i * 7) % inland.length]!));
    // France was beaten somewhere yesterday, so that both plan in this hour, Britain first.
    f.retreat[army(FRA)[6]!] = w.warfare!.battles.hours;
    w.settings.player = ENG;
    w.tick = 18;
    w.frontOrders.set(FRA, { stance: FrontStance.back, since: 0 });
    other.load(one.save());
    const planned: number[] = [];
    w.out.events.length = 0;
    try {
      PLAN_PROBE.after = (field) => {
        planned.push(w.embarked.size);
        readsTheWorld(w, `plan ${planned.length}`)(field);
      };
      planArmies(w);
      delete PLAN_PROBE.after;
      PLAN_PROBE.alone = true;
      planArmies(other.world);
    } finally {
      PLAN_PROBE.alone = false;
      delete PLAN_PROBE.after;
    }
    expect(w.embarked.has(division)).toBe(true);
    expect(planned, 'aboard after the first plan, and another plan after it').toEqual([1, 1]);
    expect(one.hash()).toBe(other.hash());
  }, 60_000);

  it("the sums the economic AI read of the land are the month's own while nothing they stand on has changed, once, and no longer", () => {
    const s = world();
    const w = s.world;
    s.step(24);
    const [FRA, ENG, HAB] = [id('FRA'), id('ENG'), id('HAB')];
    const town = capitalCell(w, HAB);
    const start = s.save();
    /** Every sea in the hands of `n`'s ships. */
    const seas = (n: number): void => {
      const { holder, days } = seaControlOf(w);
      holder.fill(n);
      days.fill(CONTROL_DAYS);
    };
    const cases: [what: string, change: () => void, read: boolean][] = [
      ['nothing', () => undefined, true],
      ['a blockade as it was', () => seas(ENG), true],
      ['the blockade lifted', () => seas(0), false],
      ['the blockade turned about', () => seas(FRA), false],
      ['a town lost', () => w.setController(town, FRA, false, FlipCause.other), false],
      ['a town given up', () => w.setOwner(town, FRA), false],
      ['an hour gone by', () => void (w.tick += 1), false],
      ['a nation more', () => void w.nations.create(), false],
      ['a town bombed', () => void w.bombDamage.set(town, 0.5), false],
      ['a month closed on them', () => runEconomyMonth(w, RULES_1805.tables), false],
    ];
    for (const [what, change, read] of cases) {
      s.load(start);
      seas(ENG);
      const sums = landSums(w);
      expect(sums.struck).toBe(false);
      expect(sums.blockade?.provinces.size ?? 0).toBeGreaterThan(5);
      // Told apart by the land's making nothing in them.
      keepSums(w, { ...sums, land: new Float64Array(sums.land.length) });
      change();
      const { gross } = monthlyAccounts(w, RULES_1805.tables);
      runEconomyMonth(w, RULES_1805.tables);
      // (A load makes the columns anew.)
      const nc = w.nations.cols;
      const living = w.nations.ids().filter((n) => nc.living[n] === 1);
      expect(living.some((n) => gross[n]! > 0)).toBe(true);
      for (const n of living) expect(nc.income[n], `${what}: ${n}`).toBe(read ? 0 : gross[n]);
      s.load(start);
    }
    // And kept as they are, they are what the month finds for itself.
    seas(ENG);
    keepSums(w, landSums(w));
    runEconomyMonth(w, RULES_1805.tables);
    const kept = s.hash();
    s.load(start);
    seas(ENG);
    runEconomyMonth(w, RULES_1805.tables);
    expect(s.hash()).toBe(kept);
  }, 60_000);
});
