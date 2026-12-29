/**
 * The scenario map build chain (PLAN 1.3–1.7) in one pure call, shared by the worker and Node:
 * province raster → terrain + crossings → island reconciliation → the scenario's own provinces
 * (ADR-1409) → ownership → cities → starting order of battle.
 */
import type { Admin1Meta } from '../../shared/admin1';
import { placeCities, type CityDef, type PlacedCity } from './cities';
import { placeOob, type OobGroup, type PlacedFormation } from './oob';
import { buildOwnership, reconcileIslands, type OwnershipRules } from './ownership';
import { frameOf } from './projection';
import { loadProvinces } from './provinces';
import { redrawnMeta, redrawProvinces, type ProvinceRedraw } from './redraw';
import { loadTerrain, type CrossingResult, type StraitDef } from './terrain';

export interface PoliticalMapInput {
  w: number;
  h: number;
  /** Shipped provinces' raster for w×h (gunzipped). */
  provincesRaw: Uint8Array;
  /** The map's own provinces (`admin1-meta`). */
  meta: readonly Admin1Meta[];
  /** The scenario's provinces, drawn out of the map's; none, the map's own. */
  redraw?: ProvinceRedraw;
  /** Shipped terrain raster for w×h (gunzipped). */
  terrainRaw: Uint8Array;
  straits: readonly StraitDef[];
  /** Nation tags; nation id = index + 1. */
  tags: readonly string[];
  rules: OwnershipRules;
  cities: readonly CityDef[];
  oob: readonly OobGroup[];
  /** Overlord tag per puppet tag (formations may deploy on their puppets' land). */
  overlordOf: ReadonlyMap<string, string>;
}

export interface PoliticalMap {
  /** The table of the provinces by id - 1: the map's, or the scenario's (`redraw`). */
  provinces: readonly Admin1Meta[];
  provinceIds: Uint16Array;
  terrain: Uint8Array;
  crossings: CrossingResult[];
  /** adm0 codes given a land cell by `reconcileIslands`. */
  islands: string[];
  /** The cell each of them was given, in the order of `islands`. */
  islandCells: number[];
  owner: Uint16Array;
  controller: Uint16Array;
  cities: PlacedCity[];
  formations: PlacedFormation[];
  /** OOB groups that found no allowed land near their anchor (indices). */
  unplacedGroups: number[];
  unmappedCountries: string[];
  unknownProvinces: string[];
  regionCells: Record<string, number>;
}

export function buildPoliticalMap(inp: PoliticalMapInput): PoliticalMap {
  const { w, h, meta, tags } = inp;
  const provinceIds = loadProvinces(inp.provincesRaw, w, h);
  const { terrain, crossings } = loadTerrain(inp.terrainRaw, w, h, inp.straits);
  // The islands are the map's and get their cells by its own table: a redrawn one (Malta) would look for land in Sicily.
  const islands = reconcileIslands(terrain, provinceIds, meta, w, h);
  const provinces = inp.redraw ? redrawnMeta(meta, inp.redraw, frameOf(w, h)) : meta;
  if (inp.redraw) redrawProvinces(provinceIds, terrain, provinces, meta.length, inp.redraw, w, h);
  const own = buildOwnership({ w, h, provinceIds, provinces, terrain, tags, rules: inp.rules });
  const cities = placeCities(inp.cities, tags, own.owner, w, h);
  const oob = placeOob({ w, h, owner: own.owner, controller: own.controller, terrain, tags, overlordOf: inp.overlordOf, groups: inp.oob });
  return { provinces, provinceIds, terrain, crossings, islands: islands.adm0, islandCells: islands.cells, ...own, cities, formations: oob.formations, unplacedGroups: oob.unplaced };
}
