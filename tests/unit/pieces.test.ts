import { describe, expect, it } from 'vitest';
import { geometryOf } from '../../src/shared/scenarios';
import { Terrain } from '../../src/shared/terrain';
import { hash32, hashToUnit } from '../../src/sim/core/hash';
import { cellOf } from '../../src/sim/data/terrain';
import { makeNavGrid, type NavGrid, type Passage } from '../../src/sim/nav/grid';
import { finerOf, piecesOf } from '../../src/sim/nav/pieces';
import { buildProvinceGraph, wideLinked } from '../../src/sim/nav/provinceGraph';
import { Sim } from '../../src/sim/sim';
import { passageOf } from '../../src/sim/systems/movement';
import { navOf, type World } from '../../src/sim/world';
import { loadAssets, tagsOf } from '../../tools/headless/assets';

// ROADMAP R565, ADR-1453: who has a way to a place, to the cell. By the provinces 50 French divisions in the north of Germany had one to France, with small states all about them.

const X = [1, -1, 0, 0, 1, 1, -1, -1];
const Y = [0, 0, 1, -1, 1, -1, 1, -1];
/** By cell, a number for the open ground that it hangs together with by the steps of a march: a flood of it, cell after cell; 0: closed, or water. */
function flood(g: NavGrid, pass: Pick<Passage, 'ok' | 'holder'>): Int32Array {
  const { w, h, component } = g;
  const out = new Int32Array(w * h);
  const open = (c: number): boolean => component[c] !== 0 && pass.ok[pass.holder[c]!] === 1;
  let next = 0;
  for (let first = 0; first < out.length; first++) {
    if (out[first] !== 0 || !open(first)) continue;
    out[first] = ++next;
    const stack = [first];
    while (stack.length > 0) {
      const c = stack.pop()!;
      const [x, y] = [c % w, Math.floor(c / w)];
      for (let d = 0; d < 8; d++) {
        const ny = y + Y[d]!;
        const nx = g.wrapX ? (x + X[d]! + w) % w : x + X[d]!;
        if (ny < 0 || ny >= h || nx < 0 || nx >= w) continue;
        const n = ny * w + nx;
        // No corner cut over water.
        if (out[n] !== 0 || !open(n) || (d >= 4 && (component[y * w + nx] === 0 || component[ny * w + x] === 0))) continue;
        out[n] = next;
        stack.push(n);
      }
    }
  }
  return out;
}
/** How many of `cells` are told to be of another piece than the flood has them in; and of how many pieces they are. */
function wrong(at: (c: number) => number, by: Int32Array, cells: Iterable<number>): [bad: number, pieces: number] {
  const [there, back] = [new Map<number, number>(), new Map<number, number>()];
  let bad = 0;
  for (const c of cells) {
    const [p, l] = [at(c), by[c]!];
    if (p < 0 || l === 0) {
      if (p >= 0 || l !== 0) bad++;
      continue;
    }
    if (!there.has(p)) there.set(p, l);
    if (!back.has(l)) back.set(l, p);
    if (there.get(p) !== l || back.get(l) !== p) bad++;
  }
  return [bad, back.size];
}

describe('the pieces of land of who marches by a passage (ROADMAP R565)', () => {
  it('are those of a plain flood of the open cells, on maps drawn by dice, where the walk by whole provinces is not', () => {
    let [split, misled, pieces] = [0, 0, 0];
    for (let seed = 1; seed <= 24; seed++) {
      const [w, h] = [[64, 97, 128][seed % 3]!, [48, 40, 64][seed % 3]!];
      let k = 0;
      const roll = (): number => hashToUnit(hash32(seed, k++));
      // Land in lumps with some straits; provinces in lumps of their own, most of them in several parts; and who holds what, in larger lumps.
      const lumps = (stay: number, draw: () => number): number[] => {
        const out: number[] = [];
        for (let c = 0; c < w * h; c++) {
          const r = roll();
          out.push(c > w && r < stay / 2 ? out[c - w]! : c % w > 0 && r < stay ? out[c - 1]! : draw());
        }
        return out;
      };
      const g = makeNavGrid(Uint8Array.from(lumps(0.84, () => (roll() < 0.3 ? Terrain.Water : roll() < 0.06 ? Terrain.Crossing : Terrain.Plains))), w, h, seed % 2 === 0);
      const pg = buildProvinceGraph(g, Uint16Array.from(lumps(0.9, () => Math.floor(roll() * 60))));
      const holder = Uint16Array.from(lumps(0.97, () => 1 + Math.floor(roll() * 6)));
      const finer = finerOf(g, pg);
      split += finer.nodeCount - pg.nodeCount;
      let before: { pass: Passage; by: Int32Array } | undefined;
      for (const shut of [[1], [2, 3], [4, 5, 6]]) {
        const ok = Uint8Array.from({ length: 7 }, (_, m) => (shut.includes(m) ? 0 : 1));
        const [open, closed] = [new Uint8Array(pg.nodeCount), new Uint8Array(pg.nodeCount)];
        for (let c = 0; c < w * h; c++) if (pg.nodeOf[c] !== 0) (ok[holder[c]!] === 1 ? open : closed)[pg.nodeOf[c]!] = 1;
        const pass: Passage = { ok, holder, open, shut: closed, keep: {} };
        const by = flood(g, pass);
        // Asked in an order of its own, and again of the same passage, which has kept what was walked.
        const cells = Array.from({ length: w * h }, (_, c) => c).sort((a, b) => hash32(seed, a) - hash32(seed, b));
        const [bad, n] = wrong(piecesOf(g, pg, pass), by, cells);
        expect([seed, shut.join(), bad]).toEqual([seed, shut.join(), 0]);
        expect(wrong(piecesOf(g, pg, pass), by, cells.reverse())[0]).toBe(0);
        // And in turn with another's of the same hour, who walks over the same cells.
        const both = [...(before ? [before] : []), { pass, by }].map((o) => ({ by: o.by, at: piecesOf(g, pg, o.pass), said: new Map<number, number>() }));
        for (const c of cells) for (const o of both) o.said.set(c, o.at(c));
        for (const o of both) expect([seed, shut.join(), wrong((c) => o.said.get(c)!, o.by, cells)[0]]).toEqual([seed, shut.join(), 0]);
        before = { pass, by };
        pieces += n;
        // By whole provinces two lands are taken for one: what was relied on before.
        const alone = Array.from({ length: pg.nodeCount }, (_, a) => a).filter((a) => open[a] === 1 && closed[a] !== 1);
        for (const a of alone) if (wideLinked(g, pg, pass, alone[0]!, a) && by[pg.centre[a]!] !== by[pg.centre[alone[0]!]!]) misled++;
      }
    }
    expect(split).toBeGreaterThan(500);
    expect(pieces).toBeGreaterThan(500);
    expect(misled).toBeGreaterThan(10);
  });

  it('for every state of 1805 and of 1848; and again when a belt is closed and opened', () => {
    for (const scenario of ['1805', '1848'] as const) {
      const w = new Sim({ scenario, seed: 1, assets: loadAssets(scenario, 'M'), options: { size: 'M' } }).world;
      const { grid, graph } = navOf(w);
      const f = w.formations.cols;
      const cells = new Set<number>(graph.centre.filter((c) => c >= 0));
      w.formations.forEach((id) => void cells.add(Math.floor(f.y[id]!) * grid.w + Math.floor(f.x[id]!)));
      const ask = (n: number): [number, number] => wrong(piecesOf(grid, graph, passageOf(w, n)), flood(grid, passageOf(w, n)), cells);
      let most = 0;
      for (const n of w.nations.ids()) {
        if (w.nations.cols.living[n] !== 1) continue;
        const [bad, pieces] = ask(n);
        expect([tagsOf(scenario)(n), bad]).toEqual([tagsOf(scenario)(n), 0]);
        most = Math.max(most, pieces);
      }
      expect(most).toBeGreaterThan(20);
      // Close about the town, and so wide that whole provinces lie inside.
      for (const wide of [2, 6]) belt(w, scenario, wide);
    }
  }, 60_000);

  /** Lyons of France's in a ring of another's land, `wide` cells off, and open again: from one hour's passage to the next, which keeps what it can. */
  function belt(w: World, scenario: '1805' | '1848', wide: number): void {
    const { grid, graph } = navOf(w);
    const { w: W, h: H } = geometryOf(scenario, 'M');
    const at = (lon: number, lat: number): number => {
      const [x, y] = cellOf(lon, lat, W, H).map(Math.floor) as [number, number];
      return y * W + x;
    };
    const [LYONS, PARIS] = [at(4.8, 45.8), at(2.35, 48.85)];
    const nations = w.nations.ids();
    const [FRA, SWI] = ['FRA', 'SWI'].map((t) => nations.find((n) => tagsOf(scenario)(n) === t)!) as [number, number];
    const joined = (): boolean => {
      const piece = piecesOf(grid, graph, passageOf(w, FRA));
      return piece(LYONS) === piece(PARIS) && piece(LYONS) >= 0;
    };
    const ring: number[] = [];
    for (let c = 0; c < W * H; c++) {
      const d = Math.hypot((c % W) - (LYONS % W), Math.floor(c / W) - Math.floor(LYONS / W));
      if (d >= wide && d < wide + 2 && w.cells.controller[c] === FRA) ring.push(c);
    }
    expect(joined()).toBe(true);
    for (const c of ring) w.setController(c, SWI);
    expect(joined()).toBe(false);
    // A gate in it opened, and closed, on each side in turn. (Of some the provinces have open ground and closed as before: what they hold tells of no change.)
    let quiet = 0;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]] as const) {
      const gate = Array.from({ length: wide + 2 }, (_, k) => LYONS + k * (dx + dy * W)).filter((c) => ring.includes(c));
      if (gate.length === 0) continue;
      const keys = w.heldKeys;
      for (const c of gate) w.setController(c, FRA);
      expect(joined()).toBe(true);
      for (const c of gate) w.setController(c, SWI);
      expect(joined()).toBe(false);
      if (w.heldKeys === keys) quiet++;
    }
    expect(quiet).toBeGreaterThan(0);
    for (const c of ring) w.setController(c, FRA);
    expect(joined()).toBe(true);
  }
});
