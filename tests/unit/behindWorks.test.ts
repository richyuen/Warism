import { describe, expect, it } from 'vitest';
import { Terrain } from '../../src/shared/terrain';
import { hash32, hashToUnit } from '../../src/sim/core/hash';
import { type ClosedWorks, findPath, makeNavGrid, type Passage, shutOff, THROUGH_WORKS } from '../../src/sim/nav/grid';
import { Sim } from '../../src/sim/sim';
import { inReach } from '../../src/sim/systems/war';
import { loadAssets } from '../../tools/headless/assets';

// ROADMAP R535 (ADR-1426): the generals' marches. A search that met closed works and found no way round them was made
// again from the start by the holders alone, and most of those found none either. What lies behind the works is walked
// first now: the answers, and the cells a refusal is remembered by, are those of the second search.

const [W, H] = [48, 32];
const FOOT = 0;

/** A small land by `seed`: plains with lakes, three holders of whom one is closed, and two works. */
function land(seed: number): { terrain: Uint8Array; pass: Passage; works: ClosedWorks; at: Int32Array } {
  const u = (a: number, b = 0): number => hashToUnit(hash32(seed, a, b));
  const terrain = new Uint8Array(W * H).fill(Terrain.Plains);
  const holder = new Uint16Array(W * H).fill(1);
  const at = new Int32Array(W * H);
  const blob = (k: number, r: number, set: (c: number) => void): void => {
    const [x0, y0] = [Math.floor(u(k, 1) * W), Math.floor(u(k, 2) * H)];
    for (let y = Math.max(0, y0 - r); y <= Math.min(H - 1, y0 + r); y++) for (let x = Math.max(0, x0 - r); x <= Math.min(W - 1, x0 + r); x++) set(y * W + x);
  };
  for (let k = 0; k < 14; k++) blob(k, 1 + Math.floor(u(k, 3) * 3), (c) => (terrain[c] = Terrain.Water));
  // A closed holder's bar from side to side with a gap in it, and works over the gap.
  const bar = 8 + Math.floor(u(90) * 30);
  const gap = Math.floor(u(91) * H);
  for (let y = 0; y < H; y++) if (y !== gap) holder[y * W + bar] = 2;
  for (let y = Math.max(0, gap - 1); y <= Math.min(H - 1, gap + 1); y++) for (let x = bar - 1; x <= bar + 1; x++) at[y * W + x] = 1;
  blob(80, 2, (c) => (at[c] = at[c] === 0 ? 2 : at[c]!));
  const bits = new Uint8Array(Math.ceil((W * H) / 8));
  for (let c = 0; c < W * H; c++) if (at[c] !== 0) bits[c >> 3]! |= 1 << (c & 7);
  const works: ClosedWorks = { bits, of: (c) => at[c]!, shut: new Set(u(92) < 0.8 ? [1, 2] : [1]) };
  return { terrain, pass: { ok: Uint8Array.from([1, 1, 0]), holder }, works, at };
}

describe('the ground behind closed works', () => {
  it('a way, or none, and what is remembered of it, as by the search round them and then the one through them', () => {
    let [through, round, none] = [0, 0, 0];
    for (let seed = 1; seed <= 800; seed++) {
      const { terrain, pass, works, at } = land(seed);
      const u = (k: number): number => hashToUnit(hash32(seed, 777, k));
      const start = Math.floor(u(1) * W * H);
      const goal = Math.floor(u(2) * W * H);
      // The works as ground nobody walks on, but those the way begins or ends in.
      const walls = terrain.slice();
      for (let c = 0; c < W * H; c++) if (at[c] !== 0 && works.shut.has(at[c]!) && at[c] !== at[start] && at[c] !== at[goal]) walls[c] = Terrain.Water;
      const byWalls = findPath(makeNavGrid(walls, W, H, false), FOOT, start, goal, undefined, pass);
      const closed: number[] = [];
      const byHolders = findPath(makeNavGrid(terrain, W, H, false), FOOT, start, goal, undefined, pass, undefined, closed);

      const before = THROUGH_WORKS.n;
      const seen: number[] = [];
      const found = findPath(makeNavGrid(terrain, W, H, false), FOOT, start, goal, undefined, { ...pass, works }, undefined, seen);
      expect(found, `seed ${seed}`).toEqual(byWalls ?? byHolders);
      if (byWalls) round++;
      else if (byHolders) through++;
      else {
        expect([...new Set(seen)].sort((a, b) => a - b), `seed ${seed}`).toEqual(closed.sort((a, b) => a - b));
        expect(seen.length, `seed ${seed}`).toBe(closed.length);
        if (THROUGH_WORKS.n > before) none++;
      }
    }
    // Every case was met: a way round, a way through the works alone, and none though works were met.
    expect(Math.min(round, through, none)).toBeGreaterThan(20);
  });

  // ROADMAP R536 (ADR-1430): most marches refused were for a goal that no way within the corridor of provinces led to, some thousand cells about it
  // cut off, and the search had walked tens of thousands on the other side to find that out.
  it('a goal shut off within the corridor, told from its own side: where the search finds no way, and nowhere else', () => {
    let [way, off, refused] = [0, 0, 0];
    for (let seed = 1; seed <= 2500; seed++) {
      const { terrain, pass, works } = land(seed);
      const u = (k: number): number => hashToUnit(hash32(seed, 778, k));
      // Provinces of eight cells by eight, some of them outside the corridor.
      const nodeOf = Uint32Array.from({ length: W * H }, (_, c) => (terrain[c] === Terrain.Water ? 0 : 1 + Math.floor(Math.floor(c / W) / 8) * 6 + Math.floor((c % W) / 8)));
      const on = Uint8Array.from({ length: 25 }, (_, node) => (node > 0 && u(10 + node) < 0.85 ? 1 : 0));
      const [start, goal] = [Math.floor(u(1) * W * H), Math.floor(u(2) * W * H)];
      const open = (c: number): boolean => terrain[c] !== Terrain.Water && on[nodeOf[c]!] === 1 && pass.ok[pass.holder[c]!] === 1;
      // (Who stands on closed ground walks out of it: that march is not asked so.)
      if (start === goal || !open(start)) continue;
      const g = makeNavGrid(terrain, W, H, false);
      const found = findPath(g, FOOT, start, goal, { nodeOf, on }, { ...pass, works });
      const told = shutOff(g, FOOT, start, goal, { nodeOf, on }, { ...pass, works });
      // A goal that is not open itself the search refuses at once: it is not walked from.
      expect(told, `seed ${seed}`).toBe(open(goal) && found === null);
      if (found) way++;
      else if (told) off++;
      else refused++;
    }
    expect(Math.min(way, off, refused)).toBeGreaterThan(100);
  });
});

describe('the reach of a war on the map of Europe', () => {
  it('ends at its edges: who holds the far west is not near who holds the far east', () => {
    const w = new Sim({ scenario: '1848', seed: 5, assets: loadAssets('1848', 'S'), options: { size: 'S' } }).world;
    const { w: width } = w.cells;
    expect(w.settings.loopingMap).toBe(false);
    const [west, east] = [w.nations.ids()[0]!, w.nations.ids()[1]!];
    // Two nations with one cell each, on one row, at the two ends of it.
    const row = 100 * width;
    for (let c = 0; c < w.cells.controller.length; c++) if (w.cells.controller[c] === west || w.cells.controller[c] === east) w.cells.controller[c] = 0;
    [w.cells.controller[row], w.cells.controller[row + width - 1]] = [west, east];
    expect(inReach(w, [west])(east)).toBe(false);
    expect(inReach(w, [east])(west)).toBe(false);
    w.cells.controller[row + 5] = east;
    expect(inReach(w, [west])(east)).toBe(true);
  });
});
