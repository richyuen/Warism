// Scenario previews (PLAN 1.43c): the political map of a scenario's start as a PNG for the title
// screen, `public/data/scenarios/<id>/preview.png`. Built from the shipped earth assets and the
// scenario data only, so `npm run data -- --previews` needs none of the pipeline's downloads.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { ScenarioAssets, ScenarioId } from '../../src/shared/protocol';
import { geometryOf, RANDOM_NATIONS, scenarioPreviewPath } from '../../src/shared/scenarios';
import type { EuropeId } from '../../src/shared/suggested';
import { isLand } from '../../src/shared/terrain';
import { buildPoliticalMap } from '../../src/sim/data/politicalMap';
import { createRandomWorld } from '../../src/sim/randomWorld';
import { frameOf, project } from '../../src/sim/data/projection';
import { mapEarthWorld } from '../../src/sim/earthWorld';
import { NATIONS_1805, SCENARIO_1805 } from '../../src/sim/scenario1805';
import { NATIONS_1848, SCENARIO_1848 } from '../../src/sim/scenario1848';
import { NATIONS_1938, politicalMapInput1938, SIZE_1938 } from '../../src/sim/scenario1938';
import type { World } from '../../src/sim/world';
import { loadAssets, loadAssets1938 } from '../headless/assets';
import { decodePng, encodePng } from './png';
import { PRINTED_SEA } from '../../src/shared/printedSea';

export const PREVIEW_W = 1024;
export const PREVIEW_H = 512;
/** The sea and the unowned land of the game's map (src/app/MapView.ts, src/render/map/mapShader.ts). */
export const SEA_RGB = [(PRINTED_SEA >> 16) & 255, (PRINTED_SEA >> 8) & 255, PRINTED_SEA & 255] as const;
export const UNOWNED_RGB = [158, 158, 148] as const;
/** The ink of the coasts and the borders (the printed map, R456, ADR-1383). */
const INK_RGB = [0x2e, 0x2c, 0x28] as const;

/**
 * A political map as RGB bytes (w·h·3): every land cell in the colour of the nation that holds it
 * (`colors[id]` = 0xRRGGBB), an ink line where the holder changes to the east or south and on the
 * coast, on the printed sea (R456); x wraps.
 */
export function politicalPreviewRgb(w: number, h: number, holder: Uint16Array, terrain: Uint8Array, colors: readonly number[]): Uint8Array {
  const rgb = new Uint8Array(w * h * 3);
  const land = (x: number, y: number): boolean => y >= 0 && y < h && isLand(terrain[y * w + ((x + w) % w)]!);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let c: readonly number[] = SEA_RGB;
      if (land(x, y)) {
        const id = holder[i]!;
        const col = colors[id];
        c = id === 0 || col === undefined ? UNOWNED_RGB : [(col >> 16) & 255, (col >> 8) & 255, col & 255];
        const east = y * w + ((x + 1) % w);
        const south = i + w;
        const border = (land(x + 1, y) && holder[east] !== id) || (land(x, y + 1) && holder[south] !== id);
        const coast = !land(x - 1, y) || !land(x + 1, y) || !land(x, y - 1) || !land(x, y + 1);
        if (coast) c = c.map((v, k) => Math.round(v * 0.1 + INK_RGB[k]! * 0.9));
        else if (border) c = c.map((v, k) => Math.round(v * 0.35 + INK_RGB[k]! * 0.65));
      }
      rgb.set(c, i * 3);
    }
  }
  return rgb;
}

/** The 1938 scenario's start at the preview size, from the shipped assets. */
export function preview1938(): Uint8Array {
  const map = buildPoliticalMap(politicalMapInput1938(loadAssets1938(PREVIEW_W), PREVIEW_W, PREVIEW_H));
  return politicalPreviewRgb(PREVIEW_W, PREVIEW_H, map.controller, map.terrain, coloursOf(NATIONS_1938));
}

/** The random world the title screen shows: one of them, the one this seed gives (ADR-110). */
export const PREVIEW_RANDOM_SEED = 7;

/**
 * A random world's start at the preview size: the world the game builds for `seed` and `nations`
 * (at the game's size, from `assets`), every second cell of every second row.
 */
export function previewRandom(assets: ScenarioAssets, seed = PREVIEW_RANDOM_SEED, nations: number = RANDOM_NATIONS.default): Uint8Array {
  return previewOfWorld(createRandomWorld(seed, nations, assets));
}

/**
 * Where the picture of a start of Europe alone begins, in cells of the size it opens at, and how many of them a pixel is: across nearly the whole
 * of its map, and from 65° north as much of its height as is half that: from Trondheim to Tripoli.
 */
export function europeWindow(): { x: number; y: number; step: number } {
  const { w, h } = geometryOf('1848');
  return { x: 0, y: Math.round(project(0, 65, frameOf(w, h))[1] * h), step: Math.floor(w / PREVIEW_W) };
}

const OLD_EUROPE = { '1805': { scenario: SCENARIO_1805, nations: NATIONS_1805 }, '1848': { scenario: SCENARIO_1848, nations: NATIONS_1848 } };

/** The start of Europe in 1848 (ROADMAP R525) or 1805 (R537), from the map alone. */
export function previewEurope(id: EuropeId, assets: ScenarioAssets): Uint8Array {
  const { scenario, nations } = OLD_EUROPE[id];
  const { cells } = mapEarthWorld(scenario, 1, assets, geometryOf(id));
  return previewOfCells(cells, coloursOf(nations), europeWindow());
}

/** The colour of each nation of a table by its id: none for no nation. */
const coloursOf = (nations: readonly { color: string }[]): number[] => [0, ...nations.map((n) => parseInt(n.color.slice(1), 16))];

/**
 * A world's political map at the preview size, every second cell of every second row at the game's size: the random
 * world's, and each year's start of the replay (ROADMAP R74b: the 1938 card shows the year chosen).
 */
export function previewOfWorld(world: World): Uint8Array {
  const { w, h } = world.cells;
  const step = w / PREVIEW_W;
  if (step !== Math.floor(step) || h / step !== PREVIEW_H) throw new Error(`the preview is not a whole fraction of ${w}×${h}`);
  const colors = [0];
  for (let id = 1; id <= world.nations.count; id++) colors.push(world.nations.cols.color[id]! & 0xffffff);
  return previewOfCells(world.cells, colors, { x: 0, y: 0, step });
}

/** The picture of a map's cells in the nations' colours: its first cell, and how many cells a pixel is. */
function previewOfCells(cells: World['cells'], colors: readonly number[], { x: x0, y: y0, step }: { x: number; y: number; step: number }): Uint8Array {
  const { w } = cells;
  const holder = new Uint16Array(PREVIEW_W * PREVIEW_H);
  const terrain = new Uint8Array(PREVIEW_W * PREVIEW_H);
  for (let y = 0; y < PREVIEW_H; y++) {
    for (let x = 0; x < PREVIEW_W; x++) {
      const from = (y0 + y * step) * w + ((x0 + x * step) % w);
      holder[y * PREVIEW_W + x] = cells.controller[from]!;
      terrain[y * PREVIEW_W + x] = cells.terrain[from]!;
    }
  }
  return politicalPreviewRgb(PREVIEW_W, PREVIEW_H, holder, terrain, colors);
}

/** Repo-relative path of a scenario's preview (served from `public/`). */
export const previewPath = (scenario: ScenarioId): string => `public/${scenarioPreviewPath(scenario)}`;

/**
 * Writes the previews whose pixels changed (with `check`: writes nothing); returns the paths that
 * changed. Pixels are compared, not file bytes: a PNG's bytes depend on the zlib that packed it.
 */
export function writePreviews(root: string, check: boolean): string[] {
  const changed: string[] = [];
    const start1938 = preview1938();
  const previews: [ScenarioId, Uint8Array][] = [
    ['1938', start1938],
    // The historical track starts as 1938 does (ROADMAP R62a).
    ['1938h', start1938],
    ['random', previewRandom(loadAssets1938(SIZE_1938.w))],
    ['1848', previewEurope('1848', loadAssets('1848'))],
    ['1805', previewEurope('1805', loadAssets('1805'))],
  ];
  for (const [scenario, rgb] of previews) {
    const rel = previewPath(scenario);
    const file = path.join(root, rel);
    const same = existsSync(file) && Buffer.from(decodePng(readFileSync(file)).rgb).equals(Buffer.from(rgb));
    if (same) continue;
    changed.push(rel);
    if (check) continue;
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, encodePng(rgb, PREVIEW_W, PREVIEW_H));
  }
  return changed;
}
