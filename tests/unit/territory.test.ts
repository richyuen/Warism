import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Terrain } from '../../src/shared/terrain';
import { hash32, hashToUnit } from '../../src/sim/core/hash';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { scanBorder } from '../../src/sim/border';
import { Sim } from '../../src/sim/sim';
import { destroyFormation } from '../../src/sim/systems/elements';
import { blocOf } from '../../src/sim/systems/supply';
import { defenceOf, frontierOf, GARRISON, HOLD_TICKS, holdHours, PRESSURE_RADIUS, takerOf, territorySystem } from '../../src/sim/systems/territory';
import { ATTACKERS, DEFENDERS, type War, Wars } from '../../src/sim/wars';
import { FlipCause, laneOf, navOf, World } from '../../src/sim/world';
import { acrossOf } from '../../src/sim/nav/crossings';
import { assets1938 } from '../helpers/earth';
import { addDivision, nationId } from '../helpers/sim1938';

// PLAN 1.14 territory pressure + frontier-set flips + connectivity rule. AT: a front advances
// like a wave (cells flipped per day within a band); no "teleport" flips behind a defended line;
// the frontier set stays bounded (perf).

const W = SIZE_1938.w;
const H = SIZE_1938.h;
const GER = nationId('GER');
const POL = nationId('POL');
const [X0, Y0] = cellOf(30.0, 50.0, W, H).map(Math.floor) as [number, number];
const BW = 40; // block: x in [X0, X0+BW), y in [Y0, Y0+BH); GER west of X0+20, POL east
const BH = 12;
const SPLIT = X0 + 20;

/**
 * A sim with no formations and a GER|POL test block on plains, the two at war. The block is
 * theirs to own too (PLAN 3.4Rj): it lies in the Soviet Union of 1938, and a cell that one of
 * them takes of a nation it is not at war with goes back to that nation.
 */
function block(seed = 1): Sim {
  const s = new Sim({ scenario: '1938', seed, assets: assets1938(W) });
  s.world.settings.aiEnabled = false; // isolate the mechanism from the AI (PLAN 1.24–1.25)
  const w = s.world;
  w.formations.ids().forEach((id) => destroyFormation(w, id));
  for (let y = Y0; y < Y0 + BH; y++) {
    for (let x = X0; x < X0 + BW; x++) {
      w.cells.terrain[y * W + x] = Terrain.Plains;
      w.setOwner(y * W + x, x < SPLIT ? GER : POL);
      w.setController(y * W + x, x < SPLIT ? GER : POL);
    }
  }
  w.wars.set(GER, POL, true);
  return s;
}

/** A division centred in cell (x, y). */
const spawn = (world: World, nation: number, x: number, y: number): number => addDivision(world, nation, x + 0.5, y + 0.5);

const gerCells = (w: World): number => {
  let n = 0;
  for (let y = Y0; y < Y0 + BH; y++) for (let x = X0; x < X0 + BW; x++) if (w.cells.controller[y * W + x] === GER) n++;
  return n;
};

/** Every cell that changed controller in a tick had a 4-neighbour held by its new controller. */
function checkConnected(before: Uint16Array, after: Uint16Array): number {
  let flips = 0;
  for (let c = 0; c < after.length; c++) {
    if (before[c] === after[c]) continue;
    flips++;
    const x = c % W;
    const ns = [c - W, c + W, x > 0 ? c - 1 : c + W - 1, x < W - 1 ? c + 1 : c - W + 1];
    expect(ns.some((n) => before[n] === after[c])).toBe(true);
  }
  return flips;
}

describe('territory pressure and fronts (PLAN 1.14)', () => {
  it('an advancing army pushes the front forward like a wave, one cell at a time', () => {
    const s = block(2);
    const w = s.world;
    const divs = [Y0 + 2, Y0 + 6, Y0 + 9].map((y) => spawn(w, GER, SPLIT - 1, y));
    for (const id of divs) s.command({ kind: 'moveFormation', id, x: X0 + BW - 3, y: w.formations.cols.y[id]! });
    const perDay: number[] = [];
    let prev = new Uint16Array(w.cells.controller);
    let dayFlips = 0;
    for (let hour = 1; hour <= 24 * 8; hour++) {
      s.step(1);
      dayFlips += checkConnected(prev, w.cells.controller);
      prev = new Uint16Array(w.cells.controller);
      if (hour % 24 === 0) {
        perDay.push(dayFlips);
        dayFlips = 0;
      }
    }
    const log = process.env['TERRITORY_LOG'];
    if (log) writeFileSync(log, JSON.stringify({ perDay, ger: gerCells(w) }));
    // Within a band: steady progress every day, never more than the hold time allows
    // (BH rows × 24/HOLD_TICKS cells per row per day).
    for (const n of perDay.slice(1)) {
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThanOrEqual(BH * Math.ceil(24 / HOLD_TICKS));
    }
    expect(gerCells(w)).toBeGreaterThan(BH * 20 + 30);
  });

  it('no teleport: a strong army behind a defended line flips nothing until the line falls', () => {
    const s = block(3);
    const w = s.world;
    // A Polish line two cells east of the border, one division per row pair.
    for (let y = Y0; y < Y0 + BH; y += 2) spawn(w, POL, SPLIT + 2, y);
    // Three German divisions deep behind it (no German-held neighbour there).
    for (const y of [Y0 + 3, Y0 + 6, Y0 + 9]) spawn(w, GER, SPLIT + 10, y);
    const before = new Uint16Array(w.cells.controller);
    for (let h = 0; h < 24 * 4; h++) {
      const prev = new Uint16Array(w.cells.controller);
      territorySystem(w);
      w.tick++;
      checkConnected(prev, w.cells.controller);
    }
    for (let y = Y0; y < Y0 + BH; y++) for (let x = SPLIT + 3; x < X0 + BW; x++) expect(w.cells.controller[y * W + x]).toBe(before[y * W + x]);
  });

  it('a defended line holds against equal pressure', () => {
    const s = block(4);
    const w = s.world;
    for (let y = Y0; y < Y0 + BH; y += 2) {
      spawn(w, POL, SPLIT, y);
      spawn(w, GER, SPLIT - 1, y);
    }
    const before = gerCells(w);
    for (let h = 0; h < 24 * 3; h++) {
      territorySystem(w);
      w.tick++;
    }
    expect(gerCells(w)).toBe(before); // equal forces: the border does not move
  });

  it('the frontier set is the border, stays consistent under flips and costs little per tick', () => {
    const s = new Sim({ scenario: '1938', seed: 1, assets: assets1938(W) });
    const w = s.world;
    w.wars.set(GER, POL, true);
    const f0 = frontierOf(w);
    // Bounded: border cells only (GER-POL plus the Spanish and Chinese fronts), not the map.
    expect(f0.size).toBeGreaterThan(50);
    expect(f0.size).toBeLessThan(6000);
    // The lane graph, built once in a game at the first sail (0.5 to 2 s; since PLAN 4.6c the
    // naval AI sails in the first days), is no cost of the ticks this measures.
    laneOf(w);
    const t0 = performance.now();
    s.step(24 * 3);
    const perTick = (performance.now() - t0) / 72;
    // Incremental upkeep equals a full rebuild.
    const incremental = [...frontierOf(w)].sort((a, b) => a - b);
    w.frontier = null;
    const rebuilt = [...frontierOf(w)].sort((a, b) => a - b);
    expect(incremental).toEqual(rebuilt);
    // The rebuild scan is the definition: a held cell with a 4-neighbour its holder is at war with,
    // or on a crossing's shore another shore of it (PLAN 7.49b1, ADR-588).
    const ctl = w.cells.controller;
    const across = acrossOf(navOf(w).grid);
    const byRule: number[] = [];
    for (let c = 0; c < W * H; c++) {
      const x = c % W;
      const nb = [c - W, c + W, x > 0 ? c - 1 : c + W - 1, x < W - 1 ? c + 1 : c - W + 1, ...(across.get(c) ?? [])].filter((n) => n >= 0 && n < W * H);
      if (ctl[c] !== 0 && nb.some((n) => ctl[n] !== 0 && w.wars.atWar(ctl[c]!, ctl[n]!))) byRule.push(c);
    }
    expect(rebuilt).toEqual(byRule);
    // The byte mask is the same set (PLAN 1.42a), also after the incremental upkeep of more flips.
    const maskCells = (): number[] => [...w.frontierMask!.keys()].filter((c) => w.frontierMask![c] === 1);
    expect(maskCells()).toEqual(rebuilt);
    s.step(24 * 2);
    expect(maskCells()).toEqual([...frontierOf(w)].sort((a, b) => a - b));
    // The blocks' bits are the mask's cells (PLAN 7.1h, ROADMAP R552), after the upkeep as well.
    expect(w.frontierBits).toEqual(blockBits(w));
    expect(perTick).toBeLessThan(25);
  });

  it('the border index kept by setController is the scan of the map, and the rebuild from it is the rule in ascending order (PLAN 7.1l1)', () => {
    const s = block(6);
    const w = s.world;
    for (const y of [Y0 + 2, Y0 + 5, Y0 + 9]) spawn(w, GER, SPLIT - 1, y);
    const bits = w.borderBits();
    s.step(24 * 4); // cells flip, through setController
    expect(w.cells.controller.filter((n, c) => n === GER && c % W >= SPLIT).length).toBeGreaterThan(0);
    w.wars.set(GER, nationId('LIT'), true); // a rebuild: a war declared
    // A cell given away outside the territory system: the index follows, the frontier rebuilds.
    w.setController(Y0 * W + X0 + 1, POL);
    expect(w.borderBits()).toBe(bits);
    expect(bits).toEqual(scanBorder(w.cells.controller, W, H));
    const rebuilt = [...frontierOf(w)];
    const ctl = w.cells.controller;
    const byRule: number[] = [];
    for (let c = 0; c < W * H; c++) {
      const x = c % W;
      const nb = [c - W, c + W, x > 0 ? c - 1 : c + W - 1, x < W - 1 ? c + 1 : c - W + 1].filter((n) => n >= 0 && n < W * H);
      if (ctl[c] !== 0 && nb.some((n) => ctl[n] !== 0 && w.wars.atWar(ctl[c]!, ctl[n]!))) byRule.push(c);
    }
    expect(rebuilt).toEqual(byRule); // the set's own order, not sorted
    // Hold progress is left on frontier cells alone, and the flipping set is exactly those cells.
    const progress = [...w.cells.flip.keys()].filter((c) => w.cells.flip[c] !== 0);
    for (const c of progress) expect(w.frontier!.has(c)).toBe(true);
    expect([...w.flipping!]).toEqual(progress);
  });

  it('a front is deterministic across save/load into a live sim', () => {
    const run = (split: boolean): number => {
      const s = block(6);
      for (const y of [Y0 + 3, Y0 + 8]) spawn(s.world, GER, SPLIT - 1, y);
      s.step(20); // mid hold
      if (!split) {
        s.step(40);
        return s.hash();
      }
      const t = new Sim({ scenario: '1938', seed: 7, assets: assets1938(W) });
      t.step(2);
      t.load(s.save());
      t.step(40);
      return t.hash();
    };
    expect(run(true)).toBe(run(false));
    expect(H).toBe(SIZE_1938.h);
  });
});

/** `World.frontierBits` as its rule has it, from the mask: two words for each block of 8 × 8 cells, four rows to a word, a bit a cell. */
function blockBits(w: World): Uint32Array {
  const { w: W, h: H } = w.cells;
  const across = Math.ceil(W / 8);
  const bits = new Uint32Array(2 * across * Math.ceil(H / 8));
  for (const [c, on] of w.frontierMask!.entries()) {
    const [x, y] = [c % W, Math.floor(c / W)];
    const word = 2 * (Math.floor(y / 8) * across + Math.floor(x / 8)) + Math.floor((y % 8) / 4);
    if (on === 1) bits[word] = bits[word]! + 2 ** (8 * (y % 4) + (x % 8));
  }
  return bits;
}

// ROADMAP R552: what a formation presses is read off the front's bits, block by block, and of the cells that are pressed only those by an enemy of their
// holder's are judged. The rule of the module's comment, written out cell by cell, says the same: at the corners and the edges of blocks, on maps whose sides
// are no whole blocks, at the map's own edges and over the seam of one that loops.
describe('the front pressed by its bits as cell by cell (ROADMAP R552)', () => {
  const dice = (seed: number): ((n: number) => number) => {
    let k = 0;
    return (n) => Math.floor(hashToUnit(hash32(seed, 552, k++)) * n);
  };
  it('the holds, the falls and the front after them are those of the rule', () => {
    const tally = { held: 0, fell: 0, eased: 0, seam: 0 };
    for (let round = 0; round < 240; round++) {
      const r = dice(round);
      const [W, H] = [[61, 37], [64, 40], [40, 64], [23, 17]][round % 4]! as [number, number];
      const w = new World(round, W, H);
      w.settings.loopingMap = r(2) === 0;
      w.cells.terrain.forEach((_, c) => (w.cells.terrain[c] = [Terrain.Plains, Terrain.Plains, Terrain.Forest, Terrain.Mountains][r(4)]!));
      for (let n = 1; n <= 5; n++) w.nations.cols.living[w.nations.create()] = 1;
      // Two against one, a fourth at war with that one beside them, a fifth at peace; and a vassal at times.
      w.wars.start([1, 2], [3], 0);
      if (r(2) === 0) w.wars.start([4], [3], 0);
      if (r(3) === 0) w.nations.cols.overlord[5] = 3;
      for (let c = 0; c < W * H; c++) w.cells.controller[c] = w.cells.owner[c] = c % W < W / 2 ? 1 : 3;
      for (let k = 0; k < 30; k++) {
        const [n, x0, y0, d] = [1 + r(5), r(W), r(H), r(6)];
        for (let y = Math.max(0, y0 - d); y <= Math.min(H - 1, y0 + d); y++) for (let x = Math.max(0, x0 - d); x <= Math.min(W - 1, x0 + d); x++) w.setController(y * W + x, n);
      }
      const f = w.formations;
      for (let k = 0; k < 40; k++) {
        const id = f.create();
        f.cols.nation[id] = 1 + r(5);
        // Many by the edges.
        f.cols.x[id] = (r(3) === 0 ? [0, 1, W - 2, W - 1][r(4)]! : r(W)) + r(8) / 8;
        f.cols.y[id] = (r(4) === 0 ? [0, 1, H - 2, H - 1][r(4)]! : r(H)) + r(8) / 8;
        f.cols.strength[id] = 500 + r(9000);
        f.cols.supply[id] = r(5) / 4;
        f.cols.retreat[id] = r(9) === 0 ? 5 : 0;
      }
      const front = [...frontierOf(w)];
      expect(w.frontierBits).toEqual(blockBits(w));
      const hold = holdHours(w);
      for (const c of front) if (r(3) === 0) w.cells.flip[c] = r(2) === 0 ? hold - 1 : 1 + r(hold - 1);
      w.flipping = null;
      const { controller, flip } = w.cells;
      const [was, before] = [controller.slice(), flip.slice()];
      const reach = w.atSizeWhole(PRESSURE_RADIUS);
      /** What nation `n` presses cell `c` with. */
      const pressure = (n: number, c: number): number => {
        let sum = 0;
        f.forEach((id) => {
          if (f.cols.nation[id] !== n || f.cols.retreat[id] !== 0 || !w.wars.nations().has(n)) return;
          let dx = Math.abs(Math.floor(f.cols.x[id]!) - (c % W));
          if (w.settings.loopingMap) dx = Math.min(dx, W - dx);
          const d = Math.max(dx, Math.abs(Math.floor(f.cols.y[id]!) - Math.floor(c / W)));
          if (d <= reach) sum += (f.cols.strength[id]! / 1000) * (0.5 + 0.5 * f.cols.supply[id]!) * (1 - d / (reach + 1));
        });
        return sum;
      };
      const want = new Map<number, { flip: number; to: number }>();
      for (const c of front) {
        const d = was[c]!;
        const [x, y] = [c % W, Math.floor(c / W)];
        const beside = [y > 0 ? c - W : -1, y < H - 1 ? c + W : -1, x > 0 ? c - 1 : w.settings.loopingMap ? c + W - 1 : -1, x < W - 1 ? c + 1 : w.settings.loopingMap ? c - W + 1 : -1].filter((k) => k >= 0);
        let [best, mostMine, taker] = [0, 0, 0];
        for (const a of new Set(beside.map((k) => was[k]!))) {
          if (a === 0 || !w.wars.atWar(a, d)) continue;
          const mine = pressure(a, c);
          let own = 0;
          for (let n = 1; n <= 5; n++) if (n === a || w.wars.together(n, a, d)) own += pressure(n, c);
          const p = own / defenceOf(w, c);
          if (p > best * (1 + 1e-12) || (Math.abs(p - best) <= best * 1e-12 && p > 0 && (mine > mostMine || (mine === mostMine && a < taker)))) [best, mostMine, taker] = [p, mine, a];
        }
        let defence = GARRISON;
        for (let n = 1; n <= 5; n++) if (n === d || w.wars.sameSide(n, d) || blocOf(w, n) === blocOf(w, d)) defence += pressure(n, c);
        const pressed = taker !== 0 && best > defence;
        const now = pressed ? before[c]! + 1 : 0;
        want.set(c, now >= hold ? { flip: 0, to: taker } : { flip: now, to: d });
        if (now >= hold) tally.fell++;
        else if (pressed) tally.held++;
        else if (before[c] !== 0) tally.eased++;
        if (pressed && w.settings.loopingMap && (x < reach || x >= W - reach)) tally.seam++;
      }
      territorySystem(w);
      for (const [c, { flip: held, to }] of want) {
        const said = `round ${round}, cell ${c % W}, ${Math.floor(c / W)}`;
        // (Freed to its owner where that one is at peace with who took it.)
        expect(controller[c], said).toBe(to === was[c] ? to : takerOf(w, to, c));
        // (A cell that is on no front any more keeps no hold.)
        expect(flip[c], said).toBe(w.frontier!.has(c) ? held : 0);
      }
      for (let c = 0; c < W * H; c++) if (!want.has(c)) expect(controller[c]).toBe(was[c]);
      // The front as it is kept after the falls is the front made anew, in the set, the mask and the bits.
      const kept = [...w.frontier!].sort((a, b) => a - b);
      expect(w.frontierBits).toEqual(blockBits(w));
      w.frontier = null;
      expect(kept).toEqual([...frontierOf(w)]);
    }
    process.stderr.write(`the front by its bits: ${JSON.stringify(tally)}\n`);
    for (const [k, n] of Object.entries(tally)) expect(n, k).toBeGreaterThan(50);
  });
});

// PLAN 1.42b (critic B1): the armies of a coalition count on the front of whichever member
// holds it. Before, only the holder's own formations pushed or defended a front.
describe('partners on a front (PLAN 1.42b)', () => {
  const ITA = nationId('ITA');
  const itaCells = (w: World): number => w.cells.controller.reduce((n, c) => n + (c === ITA ? 1 : 0), 0);

  it('what any two nations are to each other: by the table as by the list of the wars (ROADMAP R552)', () => {
    let k = 0;
    const r = (n: number): number => Math.floor(hashToUnit(hash32(553, 1, k++)) * n);
    const wars = new Wars();
    const all = [1, 2, 3, 7, 8, 40, 255, 256, 9_999, 65_535];
    // With them some that are in no war, and what is no nation at all.
    const asked = [...all, 0, 4, 30_000, 70_000, -1, NaN];
    const sideOf = (war: War, s: number): number => ((war.beside?.[s] ?? -1) >= 0 ? war.beside![s]! : 2 * war.id + s);
    const plain = {
      atWar: (a: number, b: number): boolean => wars.list.some((war) => (war.sides[0].includes(a) && war.sides[1].includes(b)) || (war.sides[1].includes(a) && war.sides[0].includes(b))),
      oneSide: (a: number, b: number): boolean => a !== b && wars.list.some((war) => war.sides.some((s) => s.includes(a) && s.includes(b))),
      beside: (a: number, b: number): boolean => a !== b && wars.list.some((v) => wars.list.some((u) => [0, 1].some((s) => [0, 1].some((q) => sideOf(v, s) === sideOf(u, q) && v.sides[s]!.includes(a) && u.sides[q]!.includes(b))))),
    };
    const seen = new Map<string, number>();
    for (let step = 0; step < 500; step++) {
      const war = wars.list[r(wars.list.length)];
      const free = all.filter((n) => !war || !war.sides.flat().includes(n));
      const n = free[r(free.length)];
      const what = r(10);
      if (what < 3 || !war) {
        const some = all.filter(() => r(3) === 0);
        const cut = 1 + r(Math.max(1, some.length - 1));
        const [a, d] = [some.slice(0, cut), some.slice(cut)];
        if (d.length > 0 && !a.some((x) => d.some((y) => wars.atWar(x, y) || wars.sameSide(x, y)))) wars.start(a, d, 0);
      } else if (what < 5) {
        if (n !== undefined) {
          war.sides[r(2) as 0 | 1].push(n);
          wars.changed();
        }
      } else if (what === 5) wars.leave(war, [war.sides[r(2)]![0]!]);
      else if (what === 6) wars.end(war);
      else if (what === 7) wars.endAllOf(all[r(all.length)]!);
      else if (what === 8) wars.set(all[r(all.length)]!, all[r(all.length)]!, r(2) === 0);
      else {
        const other = wars.list[r(wars.list.length)]!;
        if (other !== war) wars.fightBeside(war, r(2), other, r(2));
      }
      let pairs = 0;
      for (const a of asked) {
        expect(wars.fights(a), `step ${step}: ${a}`).toBe(wars.nations().has(a));
        for (const b of asked) {
          const [atWar, oneSide, beside] = [plain.atWar(a, b), plain.oneSide(a, b), plain.beside(a, b)];
          const said = `step ${step}: ${a} and ${b}`;
          expect(wars.atWar(a, b), said).toBe(a !== b && atWar);
          expect(wars.sameSide(a, b), said).toBe(!atWar && (oneSide || beside));
          expect(wars.inOneWar(a, b), said).toBe(!atWar && oneSide);
          if (a < b && atWar) pairs++;
          const what = atWar ? 'at war' : oneSide ? 'one side' : beside ? 'beside' : 'nothing';
          seen.set(what, (seen.get(what) ?? 0) + 1);
        }
      }
      expect(wars.size, `step ${step}`).toBe(pairs);
    }
    for (const what of ['at war', 'one side', 'beside', 'nothing']) expect(seen.get(what) ?? 0, what).toBeGreaterThan(100);
  });

  it('sameSide and together follow the war records', () => {
    const wars = new Wars();
    const war = wars.start([1, 2], [3], 0);
    expect(wars.sameSide(1, 2)).toBe(true);
    expect(wars.sameSide(2, 1)).toBe(true);
    expect(wars.sameSide(1, 3)).toBe(false);
    expect(wars.sameSide(1, 1)).toBe(false);
    expect(wars.together(1, 2, 3)).toBe(true);
    expect(wars.together(1, 2, 4)).toBe(false);
    // Partners in one war and enemies in another are not partners.
    const other = wars.start([1], [2], 0);
    expect(wars.sameSide(1, 2)).toBe(false);
    wars.end(other);
    expect(wars.sameSide(1, 2)).toBe(true);
    wars.end(war);
    expect(wars.sameSide(1, 2)).toBe(false);
  });

  it('wars fought beside one another: their sides are of one side, in no one war, and no pair more is at war (ROADMAP R247)', () => {
    const wars = new Wars();
    const first = wars.start([1, 2], [9], 0);
    const second = wars.start([9, 8], [3, 4], 0);
    const third = wars.start([5], [9], 0);
    const pairs = (): string[] => {
      const out: string[] = [];
      for (let a = 1; a <= 9; a++) for (let b = a + 1; b <= 9; b++) if (wars.atWar(a, b)) out.push(`${a}${b}`);
      return out;
    };
    const sides = (a: number, b: number): string => {
      expect([wars.sameSide(b, a), wars.inOneWar(b, a)]).toEqual([wars.sameSide(a, b), wars.inOneWar(a, b)]);
      return wars.inOneWar(a, b) ? 'one war' : wars.sameSide(a, b) ? 'one side' : 'none';
    };
    const before = pairs();
    expect([sides(1, 2), sides(1, 3), sides(3, 4), sides(8, 9)]).toEqual(['one war', 'none', 'one war', 'one war']);
    // The second beside the first, the third beside the second: all three on one side.
    wars.fightBeside(second, DEFENDERS, first, ATTACKERS);
    wars.fightBeside(third, ATTACKERS, second, DEFENDERS);
    expect(pairs()).toEqual(before);
    const all = (): string[] => [sides(1, 2), sides(1, 3), sides(2, 4), sides(1, 5), sides(3, 5), sides(3, 4)];
    expect(all()).toEqual(['one war', 'one side', 'one side', 'one side', 'one side', 'one war']);
    expect([wars.together(1, 3, 9), wars.together(3, 5, 9), wars.together(1, 3, 8)], 'together against a foe of both').toEqual([true, true, false]);
    // Their foes' sides are not: the first war's 9 and the second's are one nation, but 8 is in the second alone.
    expect([sides(1, 8), sides(1, 9), sides(5, 8)]).toEqual(['none', 'none', 'none']);
    // At war with one another elsewhere, they are no partners; one that leaves its war, or joins one, is in it as of then.
    const other = wars.start([1], [3], 0);
    expect([sides(1, 3), sides(1, 4)]).toEqual(['none', 'one side']);
    wars.end(other);
    expect(sides(1, 3)).toBe('one side');
    wars.leave(second, [4]);
    second.sides[DEFENDERS].push(6);
    wars.changed();
    expect([sides(1, 4), sides(1, 6), sides(5, 6)]).toEqual(['none', 'one side', 'one side']);
    // Saved and loaded.
    const copy = new Wars();
    copy.deserialize(wars.serialize());
    expect([copy.sameSide(1, 6), copy.inOneWar(1, 6), copy.inOneWar(1, 2)]).toEqual([true, false, true]);
    expect(copy.serialize()).toEqual(wars.serialize());
    // The first over: the other two are beside one another still.
    wars.end(first);
    expect([sides(1, 2), sides(1, 3), sides(3, 5), sides(3, 6)]).toEqual(['none', 'none', 'one side', 'one war']);
    // A world with none of it is as it was: no field in a record.
    expect(JSON.stringify(new Wars().start([1], [2], 0))).not.toContain('beside');
  });

  it('in whatever order wars are put beside one another, all that hang together are of one side (ROADMAP R562)', () => {
    let k = 0;
    const r = (n: number): number => Math.floor(hashToUnit(hash32(562, 1, k++)) * n);
    let [longest, ended, refused] = [0, 0, 0];
    for (let game = 0; game < 200; game++) {
      const wars = new Wars();
      // Six wars, each of two nations of its own; and by nation, whom it stands with by a plain list.
      const all = Array.from({ length: 6 }, (_, i) => wars.start([2 * i + 1], [2 * i + 2], 0));
      const group = new Map(all.flatMap((_, i) => [2 * i + 1, 2 * i + 2].map((n): [number, number[]] => [n, [n]])));
      for (let step = 0; step < 6; step++) {
        const on = wars.list;
        const [a, b] = [on[r(on.length)]!, on[r(on.length)]!];
        const [s, q] = [r(2), r(2)];
        if (a === b) {
          // One of them ends now and then: its own are in no war, the others stand together as they did.
          if (on.length > 3 && r(2) === 0) {
            for (const n of a.sides.flat()) for (const g of new Set(group.values())) if (g.includes(n)) g.splice(g.indexOf(n), 1);
            wars.end(a);
            ended++;
          }
          continue;
        }
        wars.fightBeside(a, s, b, q);
        const [one, other] = [group.get(a.sides[s]![0]!)!, group.get(b.sides[q]![0]!)!];
        // Not where the two sides of a war would be of one.
        if (on.some((w) => w.sides.flat().every((n) => one.includes(n) || other.includes(n)))) {
          if (one !== other) refused++;
          continue;
        }
        if (one !== other) {
          for (const n of one.splice(0)) {
            other.push(n);
            group.set(n, other);
          }
        }
        longest = Math.max(longest, other.length);
      }
      for (let a = 1; a <= 12; a++) {
        for (let b = 1; b <= 12; b++) expect(wars.sameSide(a, b), `game ${game}: ${a} and ${b}`).toBe(a !== b && group.get(a)!.includes(b) && group.get(a)!.includes(a));
      }
    }
    expect([longest > 3, ended > 20, refused > 20]).toEqual([true, true, true]);
  });

  it('an ally’s army pushes the front of the member that holds it; the ground goes to that member', () => {
    const s = block(3);
    const w = s.world;
    w.wars.set(GER, POL, false);
    w.wars.start([GER, ITA], [POL], 0);
    const before = gerCells(w);
    const ita0 = itaCells(w);
    for (const y of [Y0 + 3, Y0 + 8]) spawn(w, ITA, SPLIT - 1, y);
    s.step(HOLD_TICKS + 2);
    expect(gerCells(w)).toBeGreaterThan(before);
    expect(itaCells(w)).toBe(ita0);
  });

  it('the army of a nation that is not in the war moves no front', () => {
    const s = block(3);
    const w = s.world;
    const before = gerCells(w);
    for (const y of [Y0 + 3, Y0 + 8]) spawn(w, ITA, SPLIT - 1, y);
    s.step(HOLD_TICKS + 2);
    expect(gerCells(w)).toBe(before);
  });

  it('an ally’s army defends the cells of the member it stands with', () => {
    const lost = (withAlly: boolean): number => {
      const s = block(4);
      const w = s.world;
      w.wars.set(GER, POL, false);
      w.wars.start([GER, ITA], [POL], 0);
      const before = gerCells(w);
      for (const y of [Y0 + 3, Y0 + 8]) {
        spawn(w, POL, SPLIT, y);
        if (withAlly) spawn(w, ITA, SPLIT - 1, y);
      }
      s.step(HOLD_TICKS + 2);
      return before - gerCells(w);
    };
    expect(lost(false)).toBeGreaterThan(0);
    expect(lost(true)).toBe(0);
  });
});

// PLAN 7.43 (ADR-582): a side's pressure is the same for each of its nations beside a cell, so a
// tie went to the lowest id, and a puppet with no army took the land its overlord's armies won
// (seed 1307 on `bcbc99c`: Latvia, 0 men, 131 → 4,787 cells and Berlin). The tie now goes to the
// nation whose own formations press the cell most, then to the lowest id.
describe('a cell taken goes to the nation whose own army presses it (PLAN 7.43)', () => {
  const LAT = nationId('LAT');
  const SOV = nationId('SOV');

  it('an overlord’s division and its puppet with no army beside an enemy cell: the cell is the overlord’s', () => {
    expect(LAT).toBeLessThan(SOV); // the old tie-break's pick
    const s = block(5);
    const w = s.world;
    // West of the line Soviet land, a column of Latvian land along it; the target cell has
    // Latvia's cell to its west and a Soviet cell to its north.
    const yt = Y0 + 6;
    for (let y = Y0; y < Y0 + BH; y++) {
      for (let x = X0; x < SPLIT; x++) {
        const n = x === SPLIT - 1 ? LAT : SOV;
        w.setOwner(y * W + x, n);
        w.setController(y * W + x, n);
      }
    }
    w.setOwner((yt - 1) * W + SPLIT, SOV);
    w.setController((yt - 1) * W + SPLIT, SOV);
    w.wars.set(GER, POL, false);
    w.nations.cols.overlord[LAT] = SOV;
    w.wars.start([SOV, LAT], [POL], 0);
    spawn(w, SOV, SPLIT - 2, yt);
    let latMen = 0;
    w.formations.forEach((f) => { if (w.formations.cols.nation[f] === LAT) latMen++; });
    expect(latMen).toBe(0);
    const target = yt * W + SPLIT;
    expect(w.cells.controller[target]).toBe(POL);
    s.step(HOLD_TICKS + 2);
    expect(w.cells.controller[target]).toBe(SOV);
  });
});

// PLAN 3.4Rj (ADR-147): a cell taken by a nation that is not at war with its owner is the
// owner's again. Before, it was the taker's to hold with no war: no peace gave it back.
describe('a cell taken from its occupier by a third nation (PLAN 3.4Rj)', () => {
  const ITA = nationId('ITA');
  const STRIP = 3; // columns east of SPLIT that are Italy's land, held by Poland

  /** `block` with a strip of `owner`'s land that Poland holds, and no war yet. */
  function held(owner: number): Sim {
    const s = block(6);
    const w = s.world;
    for (let y = Y0; y < Y0 + BH; y++) for (let x = SPLIT; x < SPLIT + STRIP; x++) w.setOwner(y * W + x, owner);
    w.wars.set(GER, POL, false);
    return s;
  }
  /** Cells of the block by who controls them, and those held by a nation not at war with their owner. */
  const tally = (w: World): { ger: number; ita: number; noWar: number } => {
    const t = { ger: 0, ita: 0, noWar: 0 };
    const { owner, controller } = w.cells;
    for (let y = Y0; y < Y0 + BH; y++) {
      for (let x = X0; x < X0 + BW; x++) {
        const c = y * W + x;
        if (controller[c] === GER) t.ger++;
        if (controller[c] === ITA) t.ita++;
        if (owner[c] !== 0 && owner[c] !== controller[c] && !w.wars.atWar(owner[c]!, controller[c]!)) t.noWar++;
      }
    }
    return t;
  };
  const push = (s: Sim): void => {
    for (const y of [Y0 + 3, Y0 + 8]) spawn(s.world, GER, SPLIT - 1, y);
    s.step(HOLD_TICKS + 2);
  };

  it('a partner’s land goes back to the partner', () => {
    const s = held(ITA);
    s.world.wars.start([GER, ITA], [POL], 0);
    const before = tally(s.world);
    push(s);
    const after = tally(s.world);
    expect(after.ita).toBeGreaterThan(before.ita);
    expect(after.ger).toBe(before.ger);
    expect(after.noWar).toBe(0);
  });

  it('so does the land of a nation that fights the occupier in a war of its own', () => {
    const s = held(ITA);
    s.world.wars.start([GER], [POL], 0);
    s.world.wars.start([ITA], [POL], 0);
    const before = tally(s.world);
    push(s);
    const after = tally(s.world);
    expect(after.ita).toBeGreaterThan(before.ita);
    expect(after.ger).toBe(before.ger);
    expect(after.noWar).toBe(0);
  });

  it('and a puppet’s land that its overlord takes', () => {
    const s = held(ITA);
    s.world.nations.cols.overlord[ITA] = GER;
    s.world.wars.start([GER, ITA], [POL], 0);
    const before = tally(s.world);
    push(s);
    const after = tally(s.world);
    expect(after.ita).toBeGreaterThan(before.ita);
    expect(after.ger).toBe(before.ger);
    expect(after.noWar).toBe(0);
  });

  it('the enemy’s own land and nobody’s are the taker’s, as before', () => {
    for (const owner of [POL, 0]) {
      const s = held(owner);
      s.world.wars.start([GER], [POL], 0);
      const before = tally(s.world);
      push(s);
      const after = tally(s.world);
      expect(after.ger, `owner ${owner}`).toBeGreaterThan(before.ger);
      expect(after.noWar).toBe(0);
    }
  });
});

describe('the changes of controller by cause (PLAN 7.82a)', () => {
  it('a front cell taken with no defender of its side is a walk-in, one taken from a defender a battle', () => {
    const open = block(3);
    const a = open.world;
    for (const y of [Y0 + 3, Y0 + 6, Y0 + 9]) spawn(a, GER, SPLIT - 1, y);
    const before = Float64Array.from(a.flipsBy);
    open.step(24 * 10);
    const walk = a.flipsBy[FlipCause.walkIn]! - before[FlipCause.walkIn]!;
    expect(walk).toBeGreaterThan(0);
    expect(a.flipsBy[FlipCause.battle]! - before[FlipCause.battle]!).toBe(0);

    const held = block(3);
    const b = held.world;
    for (const y of [Y0 + 5, Y0 + 6]) for (let k = 0; k < 4; k++) spawn(b, GER, SPLIT - 1, y);
    spawn(b, POL, SPLIT, Y0 + 6);
    const was = Float64Array.from(b.flipsBy);
    held.step(24 * 10);
    expect(b.flipsBy[FlipCause.battle]! - was[FlipCause.battle]!).toBeGreaterThan(0);
  });
});
