/**
 * Node loader for the shipped assets of the maps (public/data/earth, and the windows' beside it, ROADMAP R531): for headless
 * runs, the data tools and the tests (`tests/helpers/earth.ts`). Mirrors the worker's AssetStore: manifest lookup
 * by kind (and width), gunzip.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fineShore, type FineShore } from '../../src/shared/fineShore';
import type { LandMask } from '../../src/shared/landMask';
import type { ScenarioAssets, ScenarioId } from '../../src/shared/protocol';
import { geometryOf } from '../../src/shared/scenarios';
import { contentOf } from '../../src/sim/content';

const DATA_DIR = path.resolve(import.meta.dirname, '../../public/data');
export const EARTH_DIR = path.join(DATA_DIR, 'earth');

/**
 * The gunzipped bytes of the shipped file `name` of a map. Read again when the gunzip fails: three times
 * in two days a full, parallel vitest run reported "incorrect data check" on an unchanged asset
 * whose sha256 another test confirmed in the same run, and reading it again succeeded (BLOCKERS,
 * 2026-10-04: not reproduced outside vitest, not explained).
 */
export function mapFile(map: string, name: string): Buffer {
  for (let attempt = 1; ; attempt++) {
    try {
      return gunzipSync(readFileSync(path.join(DATA_DIR, map, name)));
    } catch (err) {
      if (attempt >= 3) throw err;
    }
  }
}

export const earthFile = (name: string): Buffer => mapFile('earth', name);

interface Entry {
  path: string;
  kind: string;
  width: number;
  height: number;
}
const manifests = new Map<string, Entry[]>();
function entry(map: string, kind: string, width?: number): Entry {
  let assets = manifests.get(map);
  if (!assets) manifests.set(map, (assets = (JSON.parse(readFileSync(path.join(DATA_DIR, map, 'manifest.json'), 'utf8')) as { assets: Entry[] }).assets));
  const a = assets.find((x) => x.kind === kind && (width === undefined || x.width === width));
  if (!a) throw new Error(`no ${map} asset ${kind}${width === undefined ? '' : ` @${width}`}`);
  return a;
}

/** The gunzipped bytes of a map's shipped asset of `kind` (and width, when given). */
export const mapAsset = (map: string, kind: string, width?: number): Buffer => mapFile(map, entry(map, kind, width).path);
export const earthAsset = (kind: string, width?: number): Buffer => mapAsset('earth', kind, width);

const landMasks = new Map<string, LandMask>();
/** A map's fine land mask as its file has it, to oneself. */
export function landMaskFile(map: string): LandMask {
  const a = entry(map, 'landmask');
  return { w: a.width, h: a.height, bits: new Uint8Array(mapFile(map, a.path)) };
}
/** A map's fine land mask (PLAN 2.9a), read once for a process: each world made on it gives it its islets (`addIslet`). */
export function mapLandMask(map: string): LandMask {
  let mask = landMasks.get(map);
  if (!mask) landMasks.set(map, (mask = landMaskFile(map)));
  return mask;
}
/** The finer bits of a map's coast (ROADMAP R515): they go by the mask's file, before any islets. */
export function mapFineShore(map: string): FineShore {
  const file = new Uint8Array(mapAsset(map, 'shore'));
  return fineShore(landMaskFile(map), new Uint16Array(file.buffer, 0, file.length / 2));
}
export const earthLandMask = (): LandMask => mapLandMask('earth');

/** The assets of its map for a world of `scenario` at `size`, an id of `mapSizes` (absent: the scenario's own). */
export function loadAssets(scenario: ScenarioId, size?: string): ScenarioAssets {
  const { map, w } = geometryOf(scenario, size);
  return loadMapAssets(map, w);
}

/** The names of a scenario's nations in a tool's lines: the tags of its table; their ids where it has none (the random world) or a rebel's. */
export function tagsOf(scenario: ScenarioId): (n: number) => string {
  const { nations } = contentOf(scenario);
  return (n) => nations[n - 1]?.tag ?? `#${n}`;
}

/** The assets a world on `map` needs at map width w. */
export function loadMapAssets(map: string, w: number): ScenarioAssets {
  return { provinces: new Uint8Array(mapAsset(map, 'provinces', w)), admin1Meta: new Uint8Array(mapAsset(map, 'admin1-meta')), terrain: new Uint8Array(mapAsset(map, 'terrain', w)), landMask: mapLandMask(map) };
}
export const loadAssets1938 = (w: number): ScenarioAssets => loadMapAssets('earth', w);
