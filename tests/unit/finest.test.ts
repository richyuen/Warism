import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Terrain } from '../../src/shared/terrain';
import { AssetStore } from '../../src/worker/assets';
import { cellHeights, finestOf, LAND_QUANTUM_M, overCells, reliefOf, spans, type Piece } from '../../tools/data/finest';
import type { Exemplar } from '../../tools/data/terrain';
import { finerLand } from '../../tools/data/window';

// ROADMAP R541, ADR-1434: the heights and the ground of a map whose cells are few pixels of the sources, on sources made up here (the true ones are
// 600 MB, and on no test's machine). What it made of Europe is in `europeMap.test.ts`.

/** Some 2.6 pixels to a cell, as at XL: cells and pixels never meet. */
const PX = 2.637;
const [W, H] = [24, 18];
const pw = Math.ceil((W + 1) * PX);
const ph = Math.ceil((H + 1) * PX);
const lines = (cells: number): ReturnType<Piece['lines']> => [spans(W, cells, (c) => (c + 0.5) * PX), spans(H, cells, (r) => (r + 0.5) * PX)];
/** What a made-up source has at each pixel; a cell's middle is at `(c + 1) * PX`. */
const raster = (f: (x: number, y: number) => number): ((i: number) => number) => (i) => f((i % pw) + 0.5, Math.floor(i / pw) + 0.5);
const middle = (c: number): [number, number] => [((c % W) + 1) * PX, (Math.floor(c / W) + 1) * PX];

describe('a mean over cells of a few pixels', () => {
  it('counts each pixel by the part of it in the cell: a plain slope is one at every cell, without a ripple, and a whole is a whole', () => {
    for (const cells of [1, 2]) {
      const over = (f: (x: number, y: number) => number): Float64Array => overCells(...lines(cells), pw, raster(f));
      over(() => 1).forEach((v) => expect(v).toBeCloseTo(1, 12));
      // A pixel is as high as its middle all over: the part of it in a cell is off by an eighth of its rise at the most, times that part of the cell.
      const [sx, sy] = [40, 25];
      const slope = over((x, y) => 100 + sx * x + sy * y);
      const off = slope.map((v, c) => v - (100 + sx * middle(c)[0] + sy * middle(c)[1]));
      expect(Math.max(...off.map(Math.abs))).toBeLessThan((sx + sy) / 8 / (PX * cells));
    }
    // By whole pixels, two to a cell or three, it would be off by a third of a pixel's rise.
    const whole = Array.from({ length: W }, (_, c) => {
      const px = [...Array(pw).keys()].filter((p) => Math.floor((p + 0.5) / PX - 0.5) === c);
      return px.reduce((s, p) => s + p + 0.5, 0) / px.length - (c + 1) * PX;
    });
    expect(Math.max(...whole.map(Math.abs))).toBeGreaterThan(0.3);
  });

  it('knows the relief of the land under it by the land alone', () => {
    // Land west of x = 20 in steps of 0 and 200 m by the row of pixels, a sea of 3,000 m beside it.
    const isLand = raster((x) => (x < 20 ? 1 : 0));
    const height = raster((x, y) => (x < 20 ? 200 * (Math.floor(y) % 2) : -3000));
    const { land, mean, std } = reliefOf(...lines(2), pw, (i) => isLand(i) === 1, height);
    for (let c = 0; c < W * H; c++) {
      const share = Math.min(1, Math.max(0, (20 - (c % W) * PX) / (2 * PX)));
      expect(land[c]).toBeCloseTo(share, 12);
      if (share === 0) expect([mean[c], std[c]]).toEqual([0, 0]);
      else {
        expect(Math.abs(mean[c]! - 100)).toBeLessThan(20);
        expect(std[c]).toBeCloseTo(Math.sqrt(mean[c]! * (200 - mean[c]!)), 6);
      }
    }
  });
});

describe('the height of a cell', () => {
  const at = (land: boolean, f: (x: number, y: number) => number): number => cellHeights(new Uint8Array(W * H).fill(land ? 1 : 0), ...lines(1), pw, raster(f))[5 * W + 9]!;

  it('is its land\'s on a coast, with the sea in it as level, and its water\'s beside it: a cliff is a cliff', () => {
    // Cell 9 of its row is the pixels from 25.05 to 27.69: a coast at 27 leaves it 1.95 of its 2.64 of land.
    const cliff = (x: number): number => (x < 27 ? 400 : -900);
    expect(at(true, cliff)).toBe(Math.round((400 * (27 - 9.5 * PX)) / PX / LAND_QUANTUM_M) * LAND_QUANTUM_M);
    expect(at(false, (x) => (x < 26 ? 400 : -900))).toBe(-900);
  });

  it('is a lake\'s surface, and the ground\'s where all of it is under the sea\'s level', () => {
    expect(at(false, () => 372)).toBe(370);
    expect(at(true, () => -27)).toBe(-30); // the Caspian's shore: by ten metres, as the sea is
    expect(at(true, () => 1238) % LAND_QUANTUM_M).toBe(0);
    expect(at(true, () => 1238)).toBe(1240);
  });
});

describe('the ground of a cell', () => {
  const COLOUR = { plain: [200, 190, 140], grass: [150, 170, 110], forest: [60, 100, 60], sea: [255, 255, 255] } as const;
  const exemplars: Exemplar[] = [
    { name: 'plains', terrain: Terrain.Plains, rgb: [...COLOUR.plain] },
    { name: 'grass', terrain: Terrain.Grassland, rgb: [...COLOUR.grass] },
    { name: 'wood', terrain: Terrain.Forest, rgb: [...COLOUR.forest] },
  ];
  const made = (cover: (x: number, y: number) => keyof typeof COLOUR, height: (x: number, y: number) => number, land = new Uint8Array(W * H).fill(1), marsh = new Uint8Array(W * H)): Uint8Array => {
    const rgb = new Uint8Array(3 * pw * ph);
    const metres = new Float32Array(pw * ph);
    for (let i = 0; i < pw * ph; i++) {
      const [x, y] = [(i % pw) + 0.5, Math.floor(i / pw) + 0.5];
      rgb.set(COLOUR[cover(x, y)], 3 * i);
      metres[i] = height(x, y);
    }
    return finestOf(W, land, { pw, rgb, metres, lines }, exemplars, marsh, () => 47).ground;
  };
  const row = (t: Uint8Array, r = 9): number[] => [...t.subarray(r * W, (r + 1) * W)];

  it('is a valley\'s floor between mountains, not one more mountain', () => {
    // Ridges of 2,400 m that fall within three cells to a floor of 300 m, some two pixels wide, about the middle of cell 11 of each row.
    const height = (x: number): number => 300 + Math.min(2100, 300 * Math.max(0, Math.abs(x - 12 * PX) - 1.1));
    const t = row(made(() => 'grass', height));
    expect(t[11]).toBe(Terrain.Grassland);
    for (const c of [9, 10, 12, 13]) expect(t[c], `cell ${c}`).toBe(Terrain.Mountains);
    for (const c of [8, 14]) expect([Terrain.Hills, Terrain.Mountains], `cell ${c}`).toContain(t[c]); // their shoulders
    expect([t[2], t[20]]).toEqual([Terrain.Grassland, Terrain.Grassland]); // the high plain behind them
  });

  it('is a wood by the wood about it, though its own few pixels are a glade, and none by a tree', () => {
    // Every fourth patch of three pixels by three is grass in the wood of the west, every ninth pixel a tree in the plain of the east.
    const t = made((x, y) => (x < 32 ? ((Math.floor(x / 3) + 2 * Math.floor(y / 3)) % 4 === 0 ? 'grass' : 'forest') : (Math.floor(x) + 3 * Math.floor(y)) % 9 === 0 ? 'forest' : 'plain'), () => 50);
    const kinds = new Set<string>();
    for (let c = 0; c < W * H; c++) if (Math.abs((c % W) - 11) > 1) kinds.add(`${c % W < 11 ? 'west' : 'east'} ${t[c]}`);
    expect([...kinds].sort()).toEqual([`east ${Terrain.Plains}`, `west ${Terrain.Forest}`]);
  });

  it('is a marsh in an outline where it is flat, water where the mask has water, and by its neighbours where the sources have sea alone', () => {
    // The land cover's coast is before cell 13, the mask's behind cell 14; and there is an island of which the sources know nothing.
    const coast = 12.9 * PX;
    const land = Uint8Array.from({ length: W * H }, (_, c) => (c % W < 15 || c === 9 * W + 20 ? 1 : 0));
    const t = made((x) => (x < coast ? 'plain' : 'sea'), (x, y) => (x > coast ? -50 : y < 7 * PX ? 400 * (Math.floor(x) % 2) : 20), land, new Uint8Array(W * H).fill(1));
    expect(row(t)).toEqual(Array.from({ length: W }, (_, c) => (c < 15 ? Terrain.Marsh : c === 20 ? Terrain.Plains : Terrain.Water)));
    expect(row(t, 2)[4]).toBe(Terrain.Hills); // no marsh on a slope
  });

  it('is land by the mask alone: more than half of a cell, and at half what the coarser cell about it is', () => {
    const coarse = Uint8Array.from([Terrain.Water, Terrain.Forest]);
    expect([...finerLand(coarse, 2, Float32Array.from([0.5, 0.75, 0.5, 0.25, 0.25, 0, 1, 0.5]))]).toEqual([0, 1, 1, 0, 0, 0, 1, 1]);
  });
});

describe('a map\'s file made anew under its old name', () => {
  const now = new Uint8Array(gzipSync(Buffer.from('the ground of today')));
  const before = new Uint8Array(gzipSync(Buffer.from('the ground of last week')));
  const asset = { path: 'terrain.wsz', kind: 'terrain', width: 8, height: 4, bytes: now.byteLength, sha256: createHash('sha256').update(now).digest('hex') };
  /** A site with `now`, before it a browser that has kept `kept` (null: nothing). */
  const visit = (kept: Uint8Array | null, site = now): { store: AssetStore; asked: (string | undefined)[] } => {
    const asked: (string | undefined)[] = [];
    const store = new AssetStore('http://x/data/', async (url, init) => {
      if (url.endsWith('manifest.json')) return Response.json({ version: 1, assets: [asset] });
      asked.push(init?.cache);
      return new Response((init?.cache === 'reload' ? site : (kept ?? site)) as Uint8Array<ArrayBuffer>);
    });
    return { store, asked };
  };

  it('is fetched past the browser\'s store when that has the one of the version before, once, and told of when it is wrong there too', async () => {
    const text = async (s: AssetStore): Promise<string> => Buffer.from((await s.load('terrain')).bytes).toString();
    const [first, again, broken] = [visit(null), visit(before), visit(before, before)];
    expect(await text(first.store)).toBe('the ground of today');
    expect(first.asked).toEqual([undefined]);
    expect(await text(again.store)).toBe('the ground of today');
    expect(again.asked).toEqual([undefined, 'reload']);
    await expect(broken.store.load('terrain')).rejects.toThrow(/sha256 mismatch/);
    expect(broken.asked).toEqual([undefined, 'reload']);
  });
});
