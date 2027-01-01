import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import earthMap from '../../data/maps/earth/map.json';
import europeMap from '../../data/maps/europe/map.json';
import cities from '../../data/scenarios/1848/cities.json';
import type { Admin1Meta } from '../../src/shared/admin1';
import { decodeElevation } from '../../src/shared/elevation';
import { byCoast, fineBit, FINER, WORD } from '../../src/shared/fineShore';
import { maskBit } from '../../src/shared/landMask';
import { geometryOf, mapSizes, olderSize } from '../../src/shared/scenarios';
import { isLand, Terrain, TERRAIN_IDS } from '../../src/shared/terrain';
import { atWidth, CUT_W, frameOf, GLOBE, goesRound, kmPerCell, latOf, project, unproject, windowOf, WINDOWS } from '../../src/sim/data/projection';
import { loadProvinces } from '../../src/sim/data/provinces';
import { onMap } from '../../src/sim/data/terrain';
import { greatCircleKm, laneRoute } from '../../src/sim/nav/lanes';
import { NATIONS_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { orderMove } from '../../src/sim/systems/movement';
import { HOLD_TICKS, holdHours, PRESSURE_RADIUS, territorySystem } from '../../src/sim/systems/territory';
import { laneOf, navOf, seaOf, World } from '../../src/sim/world';
import { landMaskFile, loadAssets, mapAsset, mapFineShore } from '../../tools/headless/assets';
import statesJson from '../fixtures/states1848.json';

// ROADMAP R531, ADR-1422: a map that is a window on the globe, with cells of its own size: Europe, which 1848 is on. At the sizes whose cells
// are the globe's it is the globe's, cell for cell; at its finest it has four of its own to one of the globe's finest.

const [X0, Y0, W, H] = WINDOWS.europe;
const dir = path.resolve(import.meta.dirname, '../../public/data/europe');
/** Each size with the globe's cells: the globe's width, and the window's rect on it. */
const SAME = [
  ['S', 1024],
  ['M', 2048],
  ['L', 4096],
] as const;
const rect = (gw: number): [number, number, number, number] => [X0, Y0, W, H].map((v) => (v * gw) / CUT_W) as [number, number, number, number];

/** The first cell of the window at which `differs(window's cell, globe's cell)`; -1: none. */
function firstOff(gw: number, differs: (p: number, q: number) => boolean): number {
  const [x0, y0, w, h] = rect(gw);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (differs(y * w + x, (y0 + y) * gw + x0 + x)) return y * w + x;
  return -1;
}

const worlds = new Map<string, World>();
/** 1848's world at size `size` of its map (G before it: of the globe, where its games were first). */
function at(size: string): World {
  let w = worlds.get(size);
  if (!w) worlds.set(size, (w = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', size), options: { size } }).world));
  return w;
}

describe('a window on the globe', () => {
  it('its file says what it is: its sizes are of its shape, its edges the window\'s, its cells as many km as the globe\'s of that size', () => {
    expect(europeMap.sizes.map((s) => [s.w * H, windowOf(s.w, s.h), goesRound(s.w, s.h)])).toEqual(europeMap.sizes.map((s) => [s.h * W, 'europe', false]));
    expect(europeMap.wrapX).toBe(false);
    const [frame, p] = [frameOf(W, H), europeMap.projection];
    const [west, top] = unproject(0, 0, frame);
    const [east, foot] = unproject(1, 1, frame);
    expect([west, east]).toEqual([p.lonWestDeg, p.lonEastDeg]);
    expect(top).toBeCloseTo(p.latTopDeg, 9);
    expect(foot).toBeCloseTo(p.latBottomDeg, 9);
    for (const [id, gw] of SAME) {
      const { w, h } = europeMap.sizes.find((s) => s.id === id)!;
      expect(kmPerCell(w, h), id).toBeCloseTo(kmPerCell(gw), 9);
      expect([w, h]).toEqual(rect(gw).slice(2));
    }
    expect(europeMap.widthKm).toBeCloseTo(W * kmPerCell(W, H), 0);
    // Every other map is the whole globe.
    for (const s of earthMap.sizes) expect([frameOf(s.w, s.h), goesRound(s.w, s.h), windowOf(s.w, s.h)]).toEqual([GLOBE, true, null]);
  });

  // PLAN 7.1b2 to 7.1b4, on a map whose width is no globe's.
  it('a reach is as many km and a front as fast at each of its sizes as on the globe at M', () => {
    for (const { id, w, h } of europeMap.sizes) {
      const world = new World(1, w, h, geometryOf('1848', id).scale);
      for (const cells of [1, 2.5, 16]) {
        expect(world.atSize(cells), id).toBe(atWidth(w, h, cells));
        expect(world.atSize(cells) * kmPerCell(w, h), id).toBeCloseTo(cells * kmPerCell(2048), 9);
      }
      expect(kmPerCell(w, h) / holdHours(world), id).toBeCloseTo(kmPerCell(2048) / HOLD_TICKS, 9);
    }
  });

  // An army's reach is wider than a block of the front's index at the finest size: its corners' blocks alone were asked, and a front between them was not
  // pressed (Russia's 330,000 stood five years before the Imamate, on seven seeds of ten).
  it('an army presses each cell of the front within its reach at every size, wherever the two lie against the blocks of the front\'s index', () => {
    for (const { id, w, h } of europeMap.sizes) {
      const missed: string[] = [];
      let asked = 0;
      for (let k = 0; k < 8; k++) {
        const world = new World(1, w, h, geometryOf('1848', id).scale);
        const split = Math.floor(w / 16) * 8 + k; // the front runs north and south, at each place against the blocks
        for (let n = 1; n <= 2; n++) world.nations.create();
        world.cells.terrain.fill(Terrain.Plains);
        for (let c = 0; c < w * h; c++) world.cells.owner[c] = world.cells.controller[c] = c % w < split ? 1 : 2;
        world.wars.set(1, 2, true);
        const reach = world.atSizeWhole(PRESSURE_RADIUS);
        const army = world.formations.create();
        const col = world.formations.cols;
        [col.nation[army], col.strength[army], col.supply[army]] = [1, 200_000, 1];
        for (let d = 1; d <= reach; d++) {
          const y = Math.floor(h / 2) + d;
          [col.x[army], col.y[army]] = [split - d + 0.5, y + 0.5];
          world.cells.flip.fill(0);
          world.flipping = null;
          territorySystem(world);
          for (let dy = -reach; dy <= reach; dy++) {
            asked++;
            if (world.cells.flip[(y + dy) * w + split] === 0) missed.push(`${d} from the front at ${k}`);
          }
        }
      }
      expect([...new Set(missed)], id).toEqual([]);
      expect(asked, id).toBeGreaterThanOrEqual(8 * 3);
    }
  });

  it('a place is where it is on the globe, and one beyond the edges is off the map', () => {
    const frame = frameOf(W, H);
    for (const [lon, lat] of [[2.35, 48.85], [-8.6, 41.1], [55.75, 58], [31.2, 30]] as const) {
      const [u, v] = project(lon, lat);
      const [a, b] = project(lon, lat, frame);
      expect([a * W + X0, b * H + Y0].map((n) => n / CUT_W)).toEqual([expect.closeTo(u, 12), expect.closeTo(v / 2, 12)]);
      const [lon2, lat2] = unproject(a, b, frame);
      expect([lon2, lat2]).toEqual([expect.closeTo(lon, 9), expect.closeTo(lat, 9)]);
      expect(latOf(b, frame)).toBeCloseTo((lat * Math.PI) / 180, 9);
      expect(onMap(lon, lat, W, H)).toBe(true);
    }
    for (const [lon, lat] of [[-74, 40.7], [139.7, 35.7], [18.4, -33.9], [15, 78]] as const) expect(onMap(lon, lat, W, H), `${lon},${lat}`).toBe(false);
  });

  it('its files are what its manifest says, every one of them; each has its sum in its name, so that none is taken for that of the version before (R541)', () => {
    const manifest = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as { assets: { path: string; kind: string; width: number; height: number; bytes: number; sha256: string }[] };
    expect(readdirSync(dir).filter((f) => f !== 'manifest.json').sort()).toEqual(manifest.assets.map((a) => a.path).sort());
    for (const a of manifest.assets) {
      const b = readFileSync(path.join(dir, a.path));
      expect([b.byteLength, createHash('sha256').update(b).digest('hex')], a.path).toEqual([a.bytes, a.sha256]);
      expect(a.path).toContain(`-${a.sha256.slice(0, 8)}.`);
    }
    for (const kind of ['provinces', 'terrain', 'elevation']) expect(manifest.assets.filter((a) => a.kind === kind).map((a) => `${a.width}×${a.height}`)).toEqual([...europeMap.sizes].reverse().map((s) => `${s.w}×${s.h}`));
    // What its game asks for is no more than the globe's was at the size it was played at (9.3 MB).
    const own = geometryOf('1848').w;
    const asked = manifest.assets.filter((a) => ['landmask', 'shore', 'admin1-meta'].includes(a.kind) || a.width === own).reduce((s, a) => s + a.bytes, 0);
    expect(asked).toBeLessThan(3_000_000);
  });

  it.each(SAME)('at %s its land, ground, heights and provinces are the globe\'s, cell for cell', (id, gw) => {
    const [, , w, h] = rect(gw);
    const [ground, there] = [mapAsset('europe', 'terrain', w), mapAsset('earth', 'terrain', gw)];
    expect(firstOff(gw, (p, q) => ground[p] !== there[q])).toBe(-1);
    const heights = decodeElevation(new Uint8Array(mapAsset('europe', 'elevation', w)), w, h);
    const globe = decodeElevation(new Uint8Array(mapAsset('earth', 'elevation', gw)), gw, gw / 2);
    expect(firstOff(gw, (p, q) => heights[p] !== globe[q])).toBe(-1);
    const codes = (map: string): string[] => ['', ...(JSON.parse(mapAsset(map, 'admin1-meta').toString('utf8')) as Admin1Meta[]).map((m) => m.adm1)];
    const [own, all] = [codes('europe'), codes('earth')];
    const ids = loadProvinces(new Uint8Array(mapAsset('europe', 'provinces', w)), w, h);
    const allIds = loadProvinces(new Uint8Array(mapAsset('earth', 'provinces', gw)), gw, gw / 2);
    expect(firstOff(gw, (p, q) => own[ids[p]!] !== all[allIds[q]!]), id).toBe(-1);
  });

  it('its fine coast is the globe\'s, pixel for pixel, and by a coast finer bit for finer bit (R515)', () => {
    const [mask, globe] = [landMaskFile('europe'), landMaskFile('earth')];
    const k = globe.w / CUT_W;
    expect([mask.w, mask.h]).toEqual([W * k, H * k]);
    let off = 0;
    for (let y = 0; y < mask.h; y++) for (let x = 0; x < mask.w; x++) if (maskBit(mask, x, y) !== maskBit(globe, x + X0 * k, y + Y0 * k)) off++;
    expect(off).toBe(0);
    const [own, all] = [mapFineShore('europe'), mapFineShore('earth')];
    let n = 0;
    byCoast(mask, (first, are) => {
      const y = Math.floor(first / mask.w);
      for (let b = 0; b < WORD; b++) {
        if (((are >> b) & 1) === 0) continue;
        const x = first - y * mask.w + b;
        n++;
        for (let j = 0; j < FINER; j++) for (let i = 0; i < FINER; i++) if (fineBit(mask, own, x * FINER + i, y * FINER + j) !== fineBit(globe, all, (x + X0 * k) * FINER + i, (y + Y0 * k) * FINER + j)) off++;
      }
    });
    expect(n).toBeGreaterThan(200_000);
    expect(off).toBe(0);
  });
});

// ROADMAP R541, ADR-1434: out of the sources, as the globe's own were (`tools/data/finest.ts`; its rules on sources made up: `finest.test.ts`).
describe('its ground and its heights at the finest, where the globe has none so fine', () => {
  const [w, h] = [W / 2, H / 2];
  const ground = (n: number): Uint8Array => new Uint8Array(mapAsset('europe', 'terrain', n));
  const heights = (n: number): Int16Array => decodeElevation(new Uint8Array(mapAsset('europe', 'elevation', n)), n, (n * H) / W);
  const cellOf = (lon: number, lat: number): number => {
    const [u, v] = project(lon, lat, frameOf(W, H));
    return Math.floor(v * H) * W + Math.floor(u * W);
  };

  it('has as much of each kind as at the globe\'s finest, a cell in a hundred of one that is not there or beside it, and most squares of four broken up where two kinds meet', () => {
    const coarse = ground(w);
    const fine = ground(2 * w);
    const [a, b] = [new Float64Array(16), new Float64Array(16)];
    for (const t of coarse) a[t]! += 4;
    for (const t of fine) b[t]!++;
    // A valley's floor is open where a cell of twice its width was one with its slopes: fewer hills.
    for (let t = 1; t < 16; t++) if (a[t]! > 4000) expect(Math.abs(b[t]! / a[t]! - 1), `${TERRAIN_IDS[t]}: ${b[t]} cells for ${a[t]}`).toBeLessThan(t === Terrain.Hills ? 0.05 : 0.02);
    let land = 0;
    let strange = 0;
    // Where two kinds of land meet, some of the four cells within a coarser one are of the other kind.
    let edges = 0;
    let whole = 0;
    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const own = coarse[y * w + x]!;
        const near = new Set<number>();
        let dry = true;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
          const t = coarse[(y + j) * w + x + i]!;
          dry &&= isLand(t);
          if (Math.abs(i) < 2 && Math.abs(j) < 2) near.add(t);
        }
        if (!dry) continue;
        const four = [0, 1].flatMap((j) => [0, 1].map((i) => fine[(2 * y + j) * 2 * w + 2 * x + i]!));
        land += four.length;
        strange += four.filter((t) => isLand(t) && !near.has(t)).length;
        if (near.size === 1) continue;
        edges++;
        if (four.every((t) => t === own)) whole++;
      }
    }
    expect(edges).toBeGreaterThan(20000);
    expect(whole / edges).toBeLessThan(0.6);
    expect(strange / land).toBeLessThan(0.01);
  });

  const KNOWN: [kinds: string[], places: [name: string, lon: number, lat: number][]][] = [
    // The floors of the great valleys, which the globe's finest has as mountains but for Trento's.
    [['plains', 'grassland', 'forest', 'hills'], [['Bolzano', 11.35, 46.5], ['Trento', 11.12, 46.07], ['Ala', 11.0, 45.76], ['Innsbruck', 11.39, 47.27], ['Brixen', 11.66, 46.71], ['Lienz', 12.77, 46.83], ['Chur', 9.53, 46.85], ['Aosta', 7.32, 45.74]]],
    [['mountains'], [['Mont Blanc', 6.865, 45.833], ['Monte Rosa', 7.867, 45.937], ['Matterhorn', 7.66, 45.977], ['Aletsch', 8.03, 46.45], ['Bernina', 9.908, 46.382], ['Ortler', 10.545, 46.51], ['Grossglockner', 12.694, 47.074], ['Mulhacén', -3.311, 37.053], ['Etna', 15, 37.75], ['Elbrus', 42.44, 43.355], ['Kazbek', 44.52, 42.7], ['Ararat', 44.3, 39.7]]],
    [['hills'], [['Black Forest', 8.35, 48.6], ['Vosges', 7, 48], ['Brocken', 10.615, 51.8], ['Grosser Arber', 13.136, 49.113], ['Schneekoppe', 15.74, 50.736], ['Vesuvius', 14.43, 40.82], ['Ben Nevis', -5, 56.8]]],
    [['forest'], [['Teutoburg Forest', 8.85, 51.92], ['Spessart', 9.4, 49.9], ['Odenwald', 8.85, 49.6], ['Ardennes', 5.5, 50.1], ['Białowieża', 23.85, 52.75], ['Bakony', 17.8, 47.2]]],
    [['plains', 'grassland'], [['Verona', 10.99, 45.44], ['Milan', 9.19, 45.46], ['Solferino', 10.57, 45.37], ['Magenta', 8.88, 45.47], ['Königgrätz', 15.83, 50.21], ['Austerlitz', 16.76, 49.13], ['Berlin', 13.4, 52.52], ['Tiflis', 44.8, 41.7], ['Cairo', 31.24, 30.05]]],
    [['marsh'], [['Pripyat marshes', 27.5, 52]]],
    [['ice'], [['Galdhøpiggen', 8.31, 61.636], ['Jostedalsbreen', 7.1, 61.7]]],
    [['desert'], [['Sahara', 5, 31]]],
  ];

  it('known places have the ground they have: a town in a valley between mountains is not on one', () => {
    const t = ground(W);
    const wrong = KNOWN.flatMap(([kinds, places]) => places.flatMap(([name, lon, lat]) => (kinds.includes(TERRAIN_IDS[t[cellOf(lon, lat)]!]!) ? [] : [`${name}: ${TERRAIN_IDS[t[cellOf(lon, lat)]!]}, not ${kinds.join(' or ')}`])));
    expect(wrong).toEqual([]);
  });

  it('its heights are the globe\'s finest\'s on the whole, with higher peaks and lower valleys, lakes at their own level and the sea below its', () => {
    const [fine, coarse, t] = [heights(W), heights(w), ground(W)];
    let [n, sum, off] = [0, 0, 0];
    for (let c = 0; c < w * h; c++) {
      const [x, y] = [c % w, Math.floor(c / w)];
      const four = [0, 1, 2, 3].map((k) => (2 * y + (k >> 1)) * W + 2 * x + (k & 1));
      if (four.some((i) => !isLand(t[i]!))) continue;
      const d = four.reduce((s, i) => s + fine[i]! / 4, 0) - coarse[c]!;
      n++;
      sum += d;
      off += Math.abs(d);
    }
    expect(n).toBeGreaterThan(450_000);
    expect(Math.abs(sum / n)).toBeLessThan(0.5);
    expect(off / n).toBeLessThan(4);
    const at = (lon: number, lat: number): number => fine[cellOf(lon, lat)]!;
    // A cell is some 3 km wide: Mont Blanc, of 4,806 m, and Elbrus, of 5,642, are the mean of so much (2,814 and 3,898 m as the curve through the globe's had them).
    expect([at(6.865, 45.833), at(42.44, 43.355)]).toEqual([expect.closeTo(3800, -2), expect.closeTo(4700, -2)]);
    for (const [name, lon, lat, m] of [['Innsbruck', 11.39, 47.27, 574], ['Bolzano', 11.35, 46.5, 262], ['Chur', 9.53, 46.85, 593], ['Aosta', 7.32, 45.74, 583]] as const) expect(at(lon, lat) - m, name).toBeLessThan(250);
    for (const [name, lon, lat, m] of [['Lake Geneva', 6.5, 46.45, 372], ['Lake Constance', 9.35, 47.62, 395], ['Lake Ohrid', 20.72, 41.05, 693]] as const) expect(Math.abs(at(lon, lat) - m), name).toBeLessThanOrEqual(10);
    // Off Genoa and in the middle of the Black Sea it is deep; the Caspian's surface is 28 m under the sea's.
    expect(at(8.9, 44.1)).toBeLessThan(-1000);
    expect(at(34, 43.5)).toBeLessThan(-2000);
    expect(at(51.9, 47.1)).toBeLessThan(0);
  });
});

describe('1848 on the map of Europe', () => {
  /** The land of each nation, km². */
  const land = (w: World): Uint32Array => w.landCounts().owned;

  it('at the globe\'s sizes each cell has the owner, the ruler and the people it has on the globe, and nobody holds a town more or less', () => {
    const [own, globe] = [at('S'), at('GS')];
    expect(globe.cells.w).toBe(1024);
    const holds = (w: World, c: number): string => `${w.cells.owner[c]}/${w.cells.controller[c]}/${w.provinces.core[w.cells.province[c]!]}`;
    expect(firstOff(1024, (p, q) => holds(own, p) !== holds(globe, q))).toBe(-1);
    const towns = (w: World): string[] => w.cities.ids().map((c) => `${w.cities.cols.def[c]} ${w.cells.owner[w.cities.cols.cell[c]!]}`);
    expect(towns(own)).toEqual(towns(globe));
    const forces = (w: World): string[] => w.formations.ids().map((f) => `${w.formations.cols.nation[f]} ${w.formations.cols.template[f]} ${w.formations.cols.strength[f]}`);
    expect(forces(own)).toEqual(forces(globe));
    // The islands of the ice are off it (Novaya Zemlya), and no other land that anybody holds.
    const less = NATIONS_1848.flatMap((n, i) => (Math.abs(land(own)[i + 1]! - land(globe)[i + 1]!) > 1 ? [n.tag] : []));
    expect(less).toEqual(['RUE']);
    expect(land(own)[3]! / land(globe)[3]!).toBeGreaterThan(0.985);
  });

  it('at its finest each state has its land of the globe\'s L within 3 %, or by four of those cells, or is nearer its true size than it was', () => {
    const [own, globe] = [at('XL'), at('GL')];
    const truly = new Map((statesJson.states as { state: string; km2?: number }[]).map((s) => [s.state, s.km2]));
    const cell = globe.landCounts().owned.reduce((a, b) => a + b, 0) / globe.cells.owner.reduce((s, o) => s + (o !== 0 ? 1 : 0), 0);
    const off = NATIONS_1848.flatMap((n, i) => {
      const [a, b] = [land(own)[i + 1]!, land(globe)[i + 1]!];
      const real = truly.get(n.tag);
      if (real !== undefined && Math.abs(a - real) < Math.abs(b - real)) return [];
      return Math.abs(a - b) > Math.max(0.03 * b, 4 * cell) ? [`${n.tag} ${Math.round(a)} of ${Math.round(b)} km²`] : [];
    });
    expect(off).toEqual([]);
  });

  it.each(['S', 'M', 'L', 'XL'])('at %s every town is on land of its own state, every army on land, every fleet at sea, every port has its water', (size) => {
    const w = at(size);
    const g = at('GL');
    const { terrain, owner, controller } = w.cells;
    const { cols } = w.cities;
    const towns = w.cities.ids();
    if (size !== 'S') expect(towns.length).toBe(1148);
    expect(towns.filter((c) => !isLand(terrain[cols.cell[c]!]!) || controller[cols.cell[c]!] === 0).map((c) => cols.def[c])).toEqual([]);
    const lord = new Map(g.cities.ids().map((c) => [g.cities.cols.def[c]!, g.cells.owner[g.cities.cols.cell[c]!]!]));
    // At a coarser size a town by a border may lie across it: at the two finest none does.
    if (w.sizeScale >= 2) expect(towns.filter((c) => lord.get(cols.def[c]!) !== owner[cols.cell[c]!]).map((c) => cols.def[c])).toEqual([]);
    // Spain's two in Morocco are hers at every size (R532): the globe's L had Ceuta Morocco's.
    const names = cities.cities;
    for (const name of ['Ceuta', 'Melilla']) expect(towns.filter((c) => names[cols.def[c]!]!.name === name).map((c) => NATIONS_1848[owner[cols.cell[c]!]! - 1]!.tag), name).toEqual(['ESP']);
    const { x, y } = w.formations.cols;
    const cellOf = (f: number): number => Math.floor(y[f]!) * w.cells.w + Math.floor(x[f]!);
    expect(w.formations.ids().filter((f) => isLand(terrain[cellOf(f)]!) === w.isFleet(f))).toEqual([]);
    expect(w.formations.ids().filter((f) => x[f]! < 0 || y[f]! < 0 || x[f]! >= w.cells.w || y[f]! >= w.cells.h)).toEqual([]);
    const lanes = laneOf(w);
    // At S Tabriz, inland, is by a lake of a few cells, as on the globe at S: a port of none of the seas.
    expect(w.ports.flatMap((p, i) => (lanes.portNode[i]! < 0 ? [p.name] : []))).toEqual(size === 'S' ? ['Tabriz'] : []);
    // Each town has one port: a row by hand is its town's, however fine the cells.
    const called = w.ports.map((p) => p.name);
    expect(called.filter((n, i) => called.indexOf(n) !== i)).toEqual([]);
    expect([seaOf(w).dropped, lanes.dropped]).toEqual([[], []]);
  });

  it('nothing goes past an edge: no lane of the sea jumps, and no ship leaves by the west to come in by the east', () => {
    const w = at('M');
    const { w: across, h } = w.cells;
    expect([w.settings.loopingMap, navOf(w).grid.wrapX]).toEqual([false, false]);
    const lanes = laneOf(w);
    for (const e of lanes.edges) {
      for (let k = 1; k < e.cells.length; k++) {
        const [a, b] = [e.cells[k - 1]!, e.cells[k]!];
        if (k === e.landAt) continue;
        expect(Math.max(Math.abs((a % across) - (b % across)), Math.abs(Math.floor(a / across) - Math.floor(b / across)))).toBeLessThanOrEqual(1);
      }
    }
    // The Atlantic west of Portugal, and the Arabian Sea at the other edge, before there was a canal: on a map that goes round they would be neighbours.
    const place = (lon: number, lat: number): [number, number] => {
      const [u, v] = project(lon, lat, frameOf(across, h));
      return [u * across, v * h];
    };
    const [OPEN, ARABIAN, BISCAY] = [place(-25, 38), place(65, 23), place(-5, 45)];
    const [atlantic, arabian, biscay] = [OPEN, ARABIAN, BISCAY].map(([x, y]) => seaOf(w).zoneOf[Math.floor(y) * across + Math.floor(x)]!) as [number, number, number];
    expect([atlantic, arabian, biscay].every((z) => z > 0)).toBe(true);
    expect(laneRoute(lanes, atlantic - 1, arabian - 1)).toBeNull();
    expect(laneRoute(lanes, atlantic - 1, biscay - 1)).not.toBeNull();
    // Nor does a fleet's order: Britain's first has no way to the Arabian Sea, and one to Biscay.
    const fleet = w.formations.ids().find((f) => w.isFleet(f) && NATIONS_1848[w.formations.cols.nation[f]! - 1]!.tag === 'ENG')!;
    expect(orderMove(w, fleet, ...ARABIAN)).toBe(false);
    expect(orderMove(w, fleet, ...BISCAY)).toBe(true);
  });

  it('a seaway is as long as on the globe: Portsmouth to Constantinople within two in a hundred', () => {
    const length = (w: World, gw: number): number => {
      const lanes = laneOf(w);
      const node = (name: string): number => lanes.portNode[w.ports.findIndex((p) => nameOf(w, p.cell) === name)]!;
      const [a, b] = [node('Portsmouth'), node('Constantinople')];
      expect([a, b].every((n) => n >= 0), `the ports at ${gw}`).toBe(true);
      return laneRoute(lanes, a, b)!.km;
    };
    const names = cities.cities;
    const nameOf = (w: World, c: number): string | undefined => {
      const city = w.cities.ids().find((i) => w.cities.cols.cell[i] === c);
      return city === undefined ? undefined : names[w.cities.cols.def[city]!]?.name;
    };
    const [own, globe] = [length(at('M'), 526), length(at('GM'), 2048)];
    expect(own / globe).toBeGreaterThan(0.98);
    expect(own / globe).toBeLessThan(1.02);
    expect(own).toBeGreaterThan(greatCircleKm([-1.1, 50.8], [28.97, 41]));
  });
});

describe('the map 1848 was on before (ROADMAP R532)', () => {
  it('its sizes are known by a letter before them and offered to nobody; a game kept from then is on it, as it was', () => {
    expect(mapSizes('1848')).toEqual(['S', 'M', 'L', 'XL', 'GS', 'GM', 'GL']);
    expect(mapSizes('1938')).toEqual(['S', 'M', 'L']);
    expect(geometryOf('1848', 'GL')).toEqual({ map: 'earth', w: 4096, h: 2048, kmPerCell: earthMap.widthKm / 4096, wrapX: true, scale: 2, part: [1752, 176, 2754, 958], at: [2184, 580] });
    expect(geometryOf('1848')).toMatchObject({ map: 'europe', w: W, h: H, wrapX: false, scale: 4 });
    expect([olderSize('1848'), olderSize('1848', 'M'), olderSize('1938', 'S'), olderSize('1938')]).toEqual(['GL', 'GM', 'S', undefined]);
    expect(at('GS').settings.loopingMap).toBe(true);
  });

  it('a game saved on the globe goes on there as if it had never been left', () => {
    const start = (): Sim => new Sim({ scenario: '1848', seed: 3, assets: loadAssets('1848', 'GS'), options: { size: 'GS' } });
    const sim = start();
    sim.step(24 * 40);
    const bytes = sim.save();
    sim.step(24 * 10);
    const back = start();
    back.load(bytes);
    expect(back.world.settings.loopingMap).toBe(true);
    back.step(24 * 10);
    expect(back.hash()).toBe(sim.hash());
  });
});
