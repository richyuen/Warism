/**
 * City placement (PLAN 1.5, SPEC §3.3): `data/scenarios/<id>/cities.json` → cities on the w×h
 * grid with their cell, owning nation and capital role. A city on a coast often falls in a
 * sea cell at M; it belongs to the nearest owned land cell within 2 cells (its `cell`), while
 * `x, y` keep the true position for rendering. Cities with no owned land in reach are dropped.
 * One that names whose land it stands on (`of`, ROADMAP R528) has the nearest cell of that nation's: the grid puts a town by
 * a border river on either bank (Mainz stood in Nassau, Vidin in Wallachia).
 */
import { nearestCellWhere, nearestOwnedCell } from './ownership';
import { cellOf } from './terrain';
import { atWidthSnap, goesRound } from './projection';

export interface CityDef {
  name: string;
  lonLat: readonly [number, number];
  size: number;
  capitalOf?: string;
  /** The nation on whose land it stands, where the nearest cell may be a neighbour's. */
  of?: string;
}

export interface PlacedCity {
  /** Index of the city in the input list (cities.json). */
  def: number;
  name: string;
  /** True position, cells (fractional). */
  x: number;
  y: number;
  /** Land cell the city occupies (owner lookup, capture). */
  cell: number;
  size: number;
  /** Owning nation id at start. */
  owner: number;
  /** Nation id whose capital this is (0 = none). */
  capitalOf: number;
}

export const CITY_SNAP_CELLS = 2;

export function placeCities(defs: readonly CityDef[], tags: readonly string[], owner: Uint16Array, w: number, h: number): PlacedCity[] {
  const idOf = new Map(tags.map((t, i) => [t, i + 1]));
  const out: PlacedCity[] = [];
  for (let di = 0; di < defs.length; di++) {
    const d = defs[di]!;
    const [x, y] = cellOf(d.lonLat[0], d.lonLat[1], w, h);
    const capitalOf = d.capitalOf === undefined ? 0 : (idOf.get(d.capitalOf) ?? 0);
    // A capital belongs to its own nation; other cities to the one named, or whoever owns the nearest land.
    const lord = capitalOf || (d.of === undefined ? 0 : (idOf.get(d.of) ?? 0));
    let cell = lord !== 0 ? nearestOwnedCell(owner, lord, x, y, w, h, atWidthSnap(w, h, CITY_SNAP_CELLS)) : -1;
    if (cell < 0 && capitalOf === 0) cell = nearestCellWhere((c) => owner[c] !== 0, x, y, w, h, atWidthSnap(w, h, CITY_SNAP_CELLS), goesRound(w, h));
    if (cell < 0) continue;
    out.push({ def: di, name: d.name, x, y, cell, size: d.size, owner: owner[cell]!, capitalOf });
  }
  return out;
}
