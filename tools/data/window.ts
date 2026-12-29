// The files of a map that is a window on the globe (ROADMAP R531, ADR-1422): `public/data/<name>/`, cut from the globe's own as
// shipped, with no download. At the sizes whose cells are the globe's (S, M, L) they are the globe's cells and no others, so that a
// state has the land there that it has on the globe; the finest has cells half as wide as the globe's finest (`CUT_W` across):
//    - landmask: the globe's fine mask, cut (two pixels to a cell of the finest);
//    - provinces: the outlines (`admin1-geometry`) filled at the finest, the globe's rasters cut at the others; the table and the ids are
//      those of the provinces that are on the window, in the globe's order;
//    - terrain: land and water by the mask at the finest, its ground that of the globe's cell a little aside of it (`finerTerrain`),
//      until the ground is built from its sources there;
//    - elevation: at the finest the smooth curve through the globe's heights (`doubleElevation`).
// And `data/maps/<name>/seas.json`: the globe's sea zones cut to the window, a seed in the deepest cell of each part.
import { sha256Of, type MapAsset } from './files';
import { ADMIN1_Q, decodeAdmin1, type Admin1Meta } from '../../src/shared/admin1';
import { decodeElevation, encodeElevation, OCEAN_QUANTUM_M, quantizeOcean } from '../../src/shared/elevation';
import { isLand, Terrain } from '../../src/shared/terrain';
import { buildProvinceRaster, loadProvinces } from '../../src/sim/data/provinces';
import { CUT_W, frameOf, unproject, WINDOWS } from '../../src/sim/data/projection';
import { earthAsset, earthLandMask } from '../headless/assets';
import { fillUnset, landFraction } from './terrain';
import { applyCrossings, type StraitDef } from '../../src/sim/data/terrain';
import { makeNavGrid, neighbours4 } from '../../src/sim/nav/grid';
import { areaOf, buildSeaZones, seaScratch, spreadSeeds, type SeaSeed } from '../../src/sim/nav/seaZones';
import { MIN_NAMED_KM2 } from './seas';

type Rect = readonly [number, number, number, number];

/** The cells of `rect` (west, north, across, down) of a raster `w` across. */
export function cut<T extends Uint8Array | Uint16Array | Int16Array>(src: T, w: number, [x0, y0, cw, ch]: Rect): T {
  const out = new (src.constructor as new (n: number) => T)(cw * ch);
  for (let y = 0; y < ch; y++) out.set(src.subarray((y0 + y) * w + x0, (y0 + y) * w + x0 + cw) as never, y * cw);
  return out;
}

/** The same of a raster of bits (LSB first), whose rect begins and ends at whole bytes. */
export function cutBits(bits: Uint8Array, w: number, [x0, y0, cw, ch]: Rect): Uint8Array {
  if ((x0 | cw | w) & 7) throw new Error('the cut of a mask is by whole bytes');
  return cut(bits, w >> 3, [x0 >> 3, y0, cw >> 3, ch]);
}

/**
 * Twice as many heights each way: a cell of the finer level lies a quarter of a cell from the middle of the one it is in, and has the
 * height there of the smooth curve through the middles (Catmull-Rom, four of them each way). With the plane through the four middles
 * round it the slope broke at each middle, and the hills' shade was a weave of cells.
 */
export function doubleElevation(src: Int16Array, w: number, h: number): Int16Array {
  const out = new Int16Array(4 * w * h);
  /** Of the middle behind, the cell's own, the one before it and the next, a quarter of the way on; in 128ths. */
  const WEIGHTS = [-9, 111, 29, -3];
  const at = (x: number, y: number): number => src[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!;
  for (let y = 0; y < 2 * h; y++) {
    const by = y >> 1;
    const sy = y & 1 ? 1 : -1;
    for (let x = 0; x < 2 * w; x++) {
      const bx = x >> 1;
      const sx = x & 1 ? 1 : -1;
      let v = 0;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) v += WEIGHTS[i]! * WEIGHTS[j]! * at(bx + (i - 1) * sx, by + (j - 1) * sy);
      out[y * 2 * w + x] = quantizeOcean(Math.round(v / 16384));
    }
  }
  return out;
}

/** Every file of the window's map but its manifest, before they are packed. */
export function windowFiles(name: keyof typeof WINDOWS, pack: (b: Uint8Array) => Uint8Array): { files: { path: string; bytes: Uint8Array }[]; assets: MapAsset[] } {
  const [x0, y0, W, H] = WINDOWS[name];
  /** The window's rect on a globe of `gw` cells across. */
  const rect = (gw: number): Rect => [(x0 * gw) / CUT_W, (y0 * gw) / CUT_W, (W * gw) / CUT_W, (H * gw) / CUT_W];
  const files: { path: string; bytes: Uint8Array }[] = [];
  const assets: MapAsset[] = [];
  const add = (path: string, kind: MapAsset['kind'], width: number, height: number, encoding: string, data: Uint8Array): void => {
    const bytes = pack(data);
    files.push({ path, bytes });
    assets.push({ path, kind, width, height, encoding, bytes: bytes.byteLength, sha256: sha256Of(bytes) });
  };

  const mask = earthLandMask();
  const maskRect = rect(mask.w);
  const bits = cutBits(mask.bits, mask.w, maskRect);
  add(`landmask-${maskRect[2]}x${maskRect[3]}.bits.wsz`, 'landmask', maskRect[2], maskRect[3], 'gzip(bitset, LSB-first, row-major)', bits);

  // The provinces: those of the globe with a cell or their label point on the window.
  const all = JSON.parse(earthAsset('admin1-meta').toString('utf8')) as Admin1Meta[];
  const f = frameOf(W, H);
  const seeds = all.map((m) => ({ ...m, u: (m.u - f.u) / f.du, v: (m.v - f.v) / f.dv }));
  const globe = [4096, 2048, 1024].map((gw) => ({ gw, ids: cut(loadProvinces(new Uint8Array(earthAsset('provinces', gw)), gw, gw / 2), gw, rect(gw)) }));
  const finest = buildProvinceRaster(decodeAdmin1(new Uint8Array(earthAsset('admin1-geometry'))), seeds, W, H).ids;
  const has = new Uint8Array(all.length + 1);
  for (const ids of [finest, ...globe.map((g) => g.ids)]) for (const id of ids) has[id] = 1;
  has[0] = 0;
  const newId = new Uint16Array(all.length + 1);
  const meta: Admin1Meta[] = [];
  seeds.forEach((s, i) => {
    if (has[i + 1] === 0 && !(s.u >= 0 && s.u < 1 && s.v >= 0 && s.v < 1)) return;
    meta.push({ ...s, id: meta.length + 1, u: Number(s.u.toFixed(7)), v: Number(s.v.toFixed(7)) });
    newId[i + 1] = meta.length;
  });
  add('admin1-meta.json.wsz', 'admin1-meta', meta.length, 1, 'gzip(JSON Admin1Meta[])', new TextEncoder().encode(JSON.stringify(meta)));
  for (const { ids, w, h } of [{ ids: finest, w: W, h: H }, ...globe.map((g) => ({ ids: g.ids, w: rect(g.gw)[2], h: rect(g.gw)[3] }))]) {
    const own = ids.map((id) => newId[id]!);
    add(`provinces-${w}x${h}.u16.wsz`, 'provinces', w, h, 'gzip(u16 province id per cell, little-endian, row-major; src/sim/data/provinces.ts)', new Uint8Array(own.buffer, own.byteOffset, own.byteLength));
  }

  const [, , lw, lh] = rect(4096);
  const heights = cut(decodeElevation(new Uint8Array(earthAsset('elevation', 4096)), 4096, 2048), 4096, rect(4096));
  const metres = `gzip(byte-planes(row-delta(int16 metres))), ocean quantised to ${OCEAN_QUANTUM_M} m`;
  add(`elev-${W}x${H}.i16d.wsz`, 'elevation', W, H, metres, encodeElevation(doubleElevation(heights, lw, lh), W, H));
  add(`elev-${lw}x${lh}.i16d.wsz`, 'elevation', lw, lh, metres, encodeElevation(heights, lw, lh));
  for (const gw of [2048, 1024]) {
    const [, , w, h] = rect(gw);
    add(`elev-${w}x${h}.i16d.wsz`, 'elevation', w, h, metres, encodeElevation(cut(decodeElevation(new Uint8Array(earthAsset('elevation', gw)), gw, gw / 2), gw, rect(gw)), w, h));
  }

  const ground = 'gzip(u8 terrain class per cell, row-major; src/shared/terrain.ts)';
  const coarse = cut(new Uint8Array(earthAsset('terrain', 4096)), 4096, rect(4096));
  add(`terrain-${W}x${H}.u8.wsz`, 'terrain', W, H, ground, finerTerrain(coarse, lw, lh, landFraction(bits, maskRect[2], maskRect[3], W, H)));
  add(`terrain-${lw}x${lh}.u8.wsz`, 'terrain', lw, lh, ground, coarse);
  for (const gw of [2048, 1024]) {
    const [, , w, h] = rect(gw);
    add(`terrain-${w}x${h}.u8.wsz`, 'terrain', w, h, ground, cut(new Uint8Array(earthAsset('terrain', gw)), gw, rect(gw)));
  }
  if (ADMIN1_Q % CUT_W !== 0) throw new Error('the outlines are not in whole parts of a cell');
  return { files, assets };
}

/** How far the edge of a kind of ground may wander at the finer cells, in cells of the coarser. */
export const WANDER = 0.8;

/** Whole numbers' noise from -1 to 1, the same in every engine. */
function noise(x: number, y: number, salt: number): number {
  let v = Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 1, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35);
  v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
  v = Math.imul(v ^ (v >>> 12), 0x297a2d39);
  return ((v ^ (v >>> 15)) >>> 0) / 0x80000000 - 1;
}

/** The same between lattice points `step` cells apart. */
function smoothNoise(x: number, y: number, step: number, salt: number): number {
  const [gx, gy] = [Math.floor(x / step), Math.floor(y / step)];
  const [fx, fy] = [x / step - gx, y / step - gy];
  const row = (j: number): number => noise(gx, gy + j, salt) * (1 - fx) + noise(gx + 1, gy + j, salt) * fx;
  return row(0) * (1 - fy) + row(1) * fy;
}

/**
 * Cells half as wide: land where the mask has more of it than of water. Half and half, which is every third cell of a coast at two pixels to a
 * cell each way, it is what the cell it lies in is: with every such one land the coasts would grow (Greece by a twentieth). Its ground is that of the
 * coarser cell a little aside of it (`WANDER`, a smooth noise): of the cell it lies in, woods and hills would be squares on the map; as much
 * of each kind is lost as is won. Where that is water, that of the land beside it.
 */
export function finerTerrain(src: Uint8Array, w: number, h: number, land: Float32Array): Uint8Array {
  const UNSET = 255;
  const out = new Uint8Array(4 * w * h);
  const clamp = (v: number, n: number): number => Math.min(n - 1, Math.max(0, Math.floor(v)));
  for (let y = 0; y < 2 * h; y++) {
    for (let x = 0; x < 2 * w; x++) {
      const c = y * 2 * w + x;
      const own = src[(y >> 1) * w + (x >> 1)]!;
      if (land[c]! < 0.5 || (land[c]! === 0.5 && !isLand(own))) {
        out[c] = Terrain.Water;
        continue;
      }
      const ax = clamp((x + 0.5) / 2 + WANDER * smoothNoise(x, y, 2.5, 1), w);
      const ay = clamp((y + 0.5) / 2 + WANDER * smoothNoise(x, y, 2.5, 2), h);
      const aside = src[ay * w + ax]!;
      out[c] = isLand(aside) ? aside : isLand(own) ? own : UNSET;
    }
  }
  fillUnset(out, 2 * w, 2 * h, UNSET, false);
  return out;
}

/**
 * The seeds of the window's seas, at the globe's default size: the globe's zones cut to the window, and to each part of one (4-way)
 * that is a sea of its own there (`MIN_NAMED_KM2`) the zone's own seed where that lies in it, else as many as its size asks for
 * (`spreadSeeds`); of the zone's name.
 */
export function windowSeas(name: keyof typeof WINDOWS, seeds: readonly SeaSeed[], straits: readonly StraitDef[]): SeaSeed[] {
  const GW = 2048;
  const [x0, y0, w, h] = WINDOWS[name].map((v) => (v * GW) / CUT_W) as [number, number, number, number];
  const terrain = new Uint8Array(earthAsset('terrain', GW));
  applyCrossings(terrain, GW, GW / 2, straits);
  const globe = buildSeaZones(makeNavGrid(terrain, GW, GW / 2, true), seeds);
  const zone = cut(globe.zoneOf, GW, [x0, y0, w, h]);
  const own = cut(terrain, GW, [x0, y0, w, h]);
  const g = makeNavGrid(own, w, h, false);
  const s = seaScratch(g);
  const piece = new Int32Array(w * h).fill(-1);
  const part = new Int32Array(w * h).fill(-1);
  const nb: number[] = [];
  const at = new Map<string, [number, number][]>();
  for (let c0 = 0; c0 < zone.length; c0++) {
    const z = zone[c0]!;
    if (z === 0 || piece[c0] !== -1 || isLand(own[c0]!)) continue;
    const run = [c0];
    piece[c0] = c0;
    for (let head = 0; head < run.length; head++) {
      for (const m of neighbours4(run[head]!, w, h, false, nb)) {
        if (piece[m] !== -1 || zone[m] !== z) continue;
        piece[m] = c0;
        run.push(m);
      }
    }
    const seed = globe.seed[z]!;
    if (seed < 0 || areaOf(g, run) < MIN_NAMED_KM2) continue;
    run.sort((a, b) => a - b);
    const sc = globe.seedCell[z]!;
    const sx = (sc % GW) - x0;
    const sy = Math.floor(sc / GW) - y0;
    const inside = sx >= 0 && sy >= 0 && sx < w && sy < h && piece[sy * w + sx] === c0;
    const cells = inside ? [sy * w + sx] : spreadSeeds(g, s, run, piece, c0, part, 0);
    const { name: sea } = seeds[seed]!;
    const list = at.get(sea) ?? [];
    at.set(sea, list);
    for (const c of cells) list.push(inside ? [...seeds[seed]!.lonLat] : placeOf(c, w, h));
  }
  return [...at].sort((a, b) => (a[0] < b[0] ? -1 : 1)).flatMap(([sea, l]) => l.map((lonLat, k) => ({ name: sea, part: l.length === 1 ? 0 : k + 1, lonLat })));
}

function placeOf(c: number, w: number, h: number): [number, number] {
  const [lon, lat] = unproject(((c % w) + 0.5) / w, (Math.floor(c / w) + 0.5) / h, frameOf(w, h));
  return [Number(lon.toFixed(3)), Number(lat.toFixed(3))];
}
