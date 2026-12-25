import { describe, expect, it } from 'vitest';
import { ROAD_FLOATS, ROAD_REACH, roadNet } from '../../src/render/fx/roads';
import { buildLandCoverage } from '../../src/shared/landCoverage';
import { coastMask, maskBit, type LandMask } from '../../src/shared/landMask';
import { isLand, Terrain } from '../../src/shared/terrain';
import { fillFromNeighbours, nearestCellWhere, UNSET } from '../../src/sim/data/ownership';
import { cellOf } from '../../src/sim/data/terrain';
import { Heap, makeNavGrid, neighbours4, stepKm, type NavGrid } from '../../src/sim/nav/grid';
import { seedDistances } from '../../src/sim/nav/lanes';
import { buildProvinceGraph } from '../../src/sim/nav/provinceGraph';
import { areaOf, buildSeaZones, MIN_WATER_KM2, SEED_SNAP, seaScratch, spreadSeeds, type SeaSeed, type SeaZones } from '../../src/sim/nav/seaZones';

// ROADMAP R510 (ADR-1406): what a game makes of its map before the first picture is made in fewer steps than it was.
// Here the plain ways, as they stood before, on small maps drawn by dice, with a seam and without: the same to the bit.

const dice = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
};

/** Land in lumps, with a few straits: each cell the kind of one before it more often than not. */
function lumps(w: number, h: number, rnd: () => number, wet: number): Uint8Array {
  const t = new Uint8Array(w * h);
  for (let c = 0; c < t.length; c++) {
    const r = rnd();
    if (c > w && r < 0.42) t[c] = t[c - w]!;
    else if (c % w > 0 && r < 0.84) t[c] = t[c - 1]!;
    else t[c] = rnd() < wet ? Terrain.Water : rnd() < 0.06 ? Terrain.Crossing : Terrain.Plains + Math.floor(rnd() * 10);
  }
  return t;
}

const MAPS = Array.from({ length: 24 }, (_, i) => ({ seed: 100 + i, w: [64, 97, 128][i % 3]!, h: [48, 40, 64][i % 3]!, wrapX: i % 2 === 0, wet: [0.35, 0.6, 0.85][(i >> 1) % 3]! }));
const gridOf = (m: (typeof MAPS)[number]): NavGrid => makeNavGrid(lumps(m.w, m.h, dice(m.seed), m.wet), m.w, m.h, m.wrapX);

function seedsOf(m: (typeof MAPS)[number]): SeaSeed[] {
  const rnd = dice(m.seed + 1000);
  return Array.from({ length: 9 }, (_, i) => ({ name: `sea ${i}`, part: 1, lonLat: [rnd() * 359.9 - 180, rnd() * 160 - 80] as const }));
}

/** Zones as they were made: the bodies of water without a seed first, then one search from every seed at once. */
function plainZones(g: NavGrid, seeds: readonly SeaSeed[]): Pick<SeaZones, 'zoneOf' | 'count' | 'dropped'> & { seedCell: number[]; seed: number[]; adj: number[][]; cells: number[] } {
  const { w, h, terrain } = g;
  const n = w * h;
  const s = seaScratch(g);
  const zoneOf = new Uint16Array(n);
  const [seedCell, seed, dropped] = [[0], [-1], [] as number[]];
  const sea = (c: number): boolean => !isLand(terrain[c]!);
  seeds.forEach((sd, i) => {
    const [x, y] = cellOf(sd.lonLat[0], sd.lonLat[1], w, h);
    const c = nearestCellWhere((k) => sea(k) && zoneOf[k] === 0, x, y, w, h, SEED_SNAP, g.wrapX);
    if (c < 0) return void dropped.push(i);
    zoneOf[c] = seedCell.length;
    seedCell.push(c);
    seed.push(i);
  });
  const body = new Int32Array(n).fill(-1);
  const part = new Int32Array(n).fill(-1);
  for (let c0 = 0; c0 < n; c0++) {
    if (body[c0] !== -1 || !sea(c0)) continue;
    const flood = [c0];
    body[c0] = c0;
    for (let head = 0; head < flood.length; head++)
      for (const m of neighbours4(flood[head]!, w, h, g.wrapX, [])) {
        if (body[m] !== -1 || !sea(m)) continue;
        body[m] = c0;
        flood.push(m);
      }
    if (flood.some((c) => zoneOf[c] !== 0) || areaOf(g, flood) < MIN_WATER_KM2) continue;
    flood.sort((a, b) => a - b);
    for (const c of spreadSeeds(g, s, flood, body, c0, part, 0)) {
      zoneOf[c] = seedCell.length;
      seedCell.push(c);
      seed.push(-1);
    }
  }
  const queue = seedCell.slice(1);
  for (let head = 0; head < queue.length; head++)
    for (const m of neighbours4(queue[head]!, w, h, g.wrapX, [])) {
      if (zoneOf[m] !== 0 || !sea(m)) continue;
      zoneOf[m] = zoneOf[queue[head]!]!;
      queue.push(m);
    }
  const adj = seedCell.map(() => new Set<number>());
  const cells = seedCell.map(() => 0);
  for (let c = 0; c < n; c++) {
    const z = zoneOf[c]!;
    if (z === 0) continue;
    cells[z]!++;
    for (const m of neighbours4(c, w, h, g.wrapX, [])) if (zoneOf[m] !== 0 && zoneOf[m] !== z) adj[z]!.add(zoneOf[m]!);
  }
  return { zoneOf, count: seedCell.length - 1, dropped, seedCell, seed, cells, adj: adj.map((a) => [...a].sort((p, q) => p - q)) };
}

/** The distances as they were: one search from all the seeds, over one heap, eight ways a cell. */
function plainDistances(g: NavGrid, z: SeaZones): { dist: Float64Array; from: Int32Array } {
  const { w, h, terrain } = g;
  const [DX, DY] = [[1, -1, 0, 0, 1, 1, -1, -1], [0, 0, 1, -1, 1, -1, 1, -1]];
  const dist = new Float64Array(w * h).fill(Infinity);
  const from = new Int32Array(w * h).fill(-1);
  const closed = new Uint8Array(w * h);
  const heap = new Heap();
  for (let i = 1; i <= z.count; i++) {
    dist[z.seedCell[i]!] = 0;
    heap.push(0, z.seedCell[i]!);
  }
  while (heap.size > 0) {
    const c = heap.pop();
    if (closed[c]) continue;
    closed[c] = 1;
    const x = c % w;
    const y = (c - x) / w;
    for (let k = 0; k < 8; k++) {
      const [dx, dy] = [DX[k]!, DY[k]!];
      const ny = y + dy;
      if (ny < 0 || ny >= h) continue;
      let nx = x + dx;
      if (nx < 0 || nx >= w) {
        if (!g.wrapX) continue;
        nx = (nx + w) % w;
      }
      const m = ny * w + nx;
      if (closed[m] || z.zoneOf[m] !== z.zoneOf[c]) continue;
      if (dx !== 0 && dy !== 0 && (isLand(terrain[y * w + nx]!) || isLand(terrain[ny * w + x]!))) continue;
      const d = dist[c]! + stepKm(g, y, dx, dy);
      if (d < dist[m]!) {
        dist[m] = d;
        from[m] = c;
        heap.push(d, m);
      }
    }
  }
  return { dist, from };
}

describe('the map\'s build, its quick ways against the plain ones (R510)', () => {
  it('the sea zones, and the way over each to its seed', () => {
    let [zones, named, own, lost] = [0, 0, 0, 0];
    for (const m of MAPS) {
      const g = gridOf(m);
      const z = buildSeaZones(g, seedsOf(m));
      const p = plainZones(g, seedsOf(m));
      const what = `map ${m.seed}`;
      expect([...z.zoneOf], what).toEqual([...p.zoneOf]);
      expect({ count: z.count, seedCell: [...z.seedCell], seed: [...z.seed], dropped: z.dropped, cells: [...z.cells], adj: z.adj }, what).toEqual({ count: p.count, seedCell: p.seedCell, seed: p.seed, dropped: p.dropped, cells: p.cells, adj: p.adj });
      for (let i = 1; i <= z.count; i++) {
        const cells: number[] = [];
        z.zoneOf.forEach((v, c) => void (v === i && cells.push(c)));
        expect(z.areaKm2[i], `${what}: the area of zone ${i}`).toBe(areaOf(g, cells));
      }
      // On the Earth's rows, and on rows of one length, where many a cell has two ways as long as each other: the same one is taken.
      const even: NavGrid = { ...g, kx: g.kx.slice().fill(1), ky: g.ky.slice().fill(1), kd: g.kd.slice().fill(Math.SQRT2) };
      for (const [on, rows] of [[g, 'its own rows'], [even, 'even rows']] as const) {
        const d = seedDistances(on, z);
        const q = plainDistances(on, z);
        expect([...d.dist], `${what}, ${rows}`).toEqual([...q.dist]);
        expect([...d.from], `${what}, ${rows}`).toEqual([...q.from]);
      }
      zones += z.count;
      named += p.seed.filter((i) => i >= 0).length;
      own += p.seed.filter((i, k) => k > 0 && i < 0).length;
      lost += p.dropped.length;
    }
    // The dice gave the cases: seas with a name, waters with seeds of their own, seeds with no water by them.
    expect(Math.min(zones, named, own, lost)).toBeGreaterThan(10);
  });

  it('round an island as far one way as the other, the way over a sea to its seed is the one it was', () => {
    const [w, h] = [33, 33];
    const seed = 16 * w + 16;
    // A bar of land by the seed, on each of its eight sides.
    for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const terrain = new Uint8Array(w * h).fill(Terrain.Water);
      for (let i = -4; i <= 4; i++) terrain[(16 + sy + i * sx) * w + 16 + sx - i * sy] = Terrain.Plains;
      const g = makeNavGrid(terrain, w, h, false);
      const even: NavGrid = { ...g, kx: g.kx.slice().fill(1), ky: g.ky.slice().fill(1), kd: g.kd.slice().fill(Math.SQRT2) };
      const z = { zoneOf: Uint16Array.from(terrain, (t) => (isLand(t) ? 0 : 1)), count: 1, seedCell: Uint32Array.of(0, seed) } as unknown as SeaZones;
      expect([...seedDistances(even, z).from], `the bar to (${sx}, ${sy})`).toEqual([...plainDistances(even, z).from]);
    }
  });

  it('the lands in one piece, and the provinces that touch', () => {
    let lands = 0;
    for (const m of MAPS) {
      const g = gridOf(m);
      const n = m.w * m.h;
      const what = `map ${m.seed}`;
      const walk = (c: number): boolean => g.terrain[c] !== Terrain.Water;
      const comp = new Uint32Array(n);
      let next = 1;
      for (let s = 0; s < n; s++) {
        if (comp[s] !== 0 || !walk(s)) continue;
        comp[s] = next;
        const stack = [s];
        while (stack.length)
          for (const k of neighbours4(stack.pop()!, m.w, m.h, m.wrapX, []))
            if (comp[k] === 0 && walk(k)) {
              comp[k] = next;
              stack.push(k);
            }
        next++;
      }
      expect([...g.component], what).toEqual([...comp]);
      lands += next - 1;
      // Provinces in lumps of their own, one cell in ten with none.
      const rnd = dice(m.seed + 2000);
      const province = new Uint16Array(n);
      for (let c = 0; c < n; c++) province[c] = c > m.w && rnd() < 0.45 ? province[c - m.w]! : c % m.w > 0 && rnd() < 0.8 ? province[c - 1]! : rnd() < 0.1 ? 0 : 1 + Math.floor(rnd() * 40);
      const pg = buildProvinceGraph(g, province);
      const adj = Array.from({ length: pg.nodeCount }, () => new Set<number>());
      const cells = new Array<number>(pg.nodeCount).fill(0);
      for (let c = 0; c < n; c++) {
        const a = pg.nodeOf[c]!;
        if (a === 0) continue;
        cells[a]!++;
        for (const k of neighbours4(c, m.w, m.h, m.wrapX, [])) if (pg.nodeOf[k] !== 0 && pg.nodeOf[k] !== a) adj[a]!.add(pg.nodeOf[k]!);
      }
      expect(pg.adj, what).toEqual(adj.map((s) => [...s].sort((p, q) => p - q)));
      expect([...pg.cells], what).toEqual(cells);
    }
    expect(lands).toBeGreaterThan(200);
  });

  it('land no province covers: the owner most of its neighbours have, pass after pass over the whole map', () => {
    let [filled, nobody] = [0, 0];
    for (const m of MAPS) {
      const rnd = dice(m.seed + 3000);
      const terrain = gridOf(m).terrain;
      const before = Uint16Array.from(terrain, (t) => (!isLand(t) ? 0 : rnd() < 0.75 ? UNSET : Math.floor(rnd() * 6)));
      const plain = before.slice();
      for (let pass = 0; pass < 64; pass++) {
        const todo: [number, number][] = [];
        for (let c = 0; c < plain.length; c++) {
          if (plain[c] !== UNSET) continue;
          const by = new Map<number, number>();
          const [x, y] = [c % m.w, Math.floor(c / m.w)];
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              if ((dx === 0 && dy === 0) || y + dy < 0 || y + dy >= m.h) continue;
              const k = (y + dy) * m.w + ((x + dx + m.w) % m.w);
              if (isLand(terrain[k]!) && plain[k] !== UNSET) by.set(plain[k]!, (by.get(plain[k]!) ?? 0) + 1);
            }
          const best = [...by].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
          if (best) todo.push([c, best[0]]);
        }
        for (const [c, o] of todo) plain[c] = o;
        if (todo.length === 0) break;
      }
      const got = before.slice();
      fillFromNeighbours(got, terrain, m.w, m.h);
      // What no pass reached is an islet's, whose owner is looked for further out (as before).
      for (let c = 0; c < got.length; c++) {
        if (plain[c] === UNSET) nobody++;
        else expect(got[c], `map ${m.seed}, cell ${c}`).toBe(plain[c]);
        if (before[c] === UNSET) filled++;
      }
      expect([...got]).not.toContain(UNSET);
    }
    expect(filled).toBeGreaterThan(5000);
    expect(nobody).toBeGreaterThan(5);
  });

  it('the coast the page draws and the one it keeps, bit by bit of the mask', () => {
    const rnd = dice(7);
    const mask: LandMask = { w: 512, h: 256, bits: new Uint8Array((512 * 256) / 8) };
    // Round lands, and west of the middle a pixel in fifty the other way.
    const lands = Array.from({ length: 24 }, () => [rnd() * 512, rnd() * 256, 10 + rnd() * 30] as const);
    for (let i = 0; i < 512 * 256; i++) {
      const [x, y] = [i % 512, i >> 9];
      const land = lands.some(([lx, ly, r]) => (x - lx) ** 2 + (y - ly) ** 2 < r * r);
      if (land !== (x < 256 && rnd() < 0.02)) mask.bits[i >> 3]! |= 1 << (i & 7);
    }
    for (const factor of [2, 4, 8]) {
      const cov = buildLandCoverage(mask.bits, mask.w, mask.h, factor);
      expect([cov.w, cov.h]).toEqual([mask.w / factor, mask.h / factor]);
      for (let y = 0; y < cov.h; y++)
        for (let x = 0; x < cov.w; x++) {
          let n = 0;
          for (let j = 0; j < factor; j++) for (let i = 0; i < factor; i++) if (maskBit(mask, x * factor + i, y * factor + j)) n++;
          if (cov.data[y * cov.w + x] !== Math.round((n * 255) / factor ** 2)) expect.fail(`by ${factor}, texel (${x}, ${y})`);
        }
    }
    // Cells of 8 and 16 pixels, whole bytes, and of 4, half ones.
    for (const k of [4, 8, 16]) {
      const kept = coastMask(mask, mask.w / k);
      const kinds = [0, 0, 0];
      let block = 0;
      for (let cy = 0; cy < kept.ch; cy++) {
        expect(kept.rowStart[cy]).toBe(block);
        for (let cx = 0; cx < kept.cw; cx++) {
          const bits = Array.from({ length: k * k }, (_, i) => maskBit(mask, cx * k + (i % k), cy * k + Math.floor(i / k)));
          const kind = bits.every(Boolean) ? 1 : bits.some(Boolean) ? 2 : 0;
          kinds[kind]!++;
          if (kept.state[cy * kept.cw + cx] !== kind) expect.fail(`cell (${cx}, ${cy}) of ${k}`);
          if (kind !== 2) continue;
          expect(kept.xs[block]).toBe(cx);
          bits.forEach((b, i) => {
            if (((kept.blocks[block * ((k * k) / 8) + (i >> 3)]! >> (i & 7)) & 1) !== Number(b)) expect.fail(`pixel ${i} of cell (${cx}, ${cy}) of ${k}`);
          });
          block++;
        }
      }
      expect([kept.rowStart[kept.ch], kept.xs.length, kept.blocks.length]).toEqual([block, block, (block * k * k) / 8]);
      expect(Math.min(...kinds), `cells of ${k} px of each kind`).toBeGreaterThan(10);
    }
  });

  it('the roads: every two towns near enough with none between them', () => {
    for (const wrapX of [true, false]) {
      const rnd = dice(wrapX ? 11 : 12);
      const [w, h] = [100, 60];
      const towns = Array.from({ length: 220 }, () => ({ x: rnd() * w, y: rnd() * h }));
      const dx = (a: number, b: number): number => {
        const d = towns[b]!.x - towns[a]!.x;
        return wrapX ? d - Math.round(d / w) * w : d;
      };
      const far = (a: number, b: number): number => dx(a, b) ** 2 + (towns[b]!.y - towns[a]!.y) ** 2;
      const want = new Set<string>();
      towns.forEach((_, i) =>
        towns.forEach((__, j) => {
          if (j > i && far(i, j) <= ROAD_REACH ** 2 && !towns.some((___, k) => k !== i && k !== j && far(i, k) + far(j, k) < far(i, j))) want.add(`${Math.fround(towns[i]!.x)} ${Math.fround(towns[i]!.x + dx(i, j))}`);
        }),
      );
      const net = roadNet(towns, w, wrapX, () => true);
      const got = new Set<string>();
      for (let i = 0; i < net.length; i += ROAD_FLOATS) got.add(`${net[i]} ${net[i + 2]}`);
      expect(net.length / ROAD_FLOATS, 'each road once').toBe(got.size);
      expect(got).toEqual(want);
      expect(want.size).toBeGreaterThan(200);
    }
  });
});
