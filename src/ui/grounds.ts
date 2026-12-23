import { isLand, TERRAIN_IDS } from '../shared/terrain';

/** A row of the Terrain mode's key: the colour the map prints a land class in, and its name's i18n key. */
export type Ground = [number, string];

/**
 * What the Terrain mode's key lists (ROADMAP R493): the land classes a terrain layer has, in the table's order, each in its colour
 * of `colors`, which come with the map and which it is printed with. No cell of 1938's map is Urban until one is painted, and
 * its grey is near the mountains'.
 */
export function groundsOf(cells: Uint8Array, colors: readonly number[]): Ground[] {
  const all = (1 << TERRAIN_IDS.length) - 1;
  let seen = 0;
  for (let i = 0; i < cells.length && seen !== all; i++) seen |= 1 << cells[i]!;
  return TERRAIN_IDS.flatMap((id, c): Ground[] => (isLand(c) && (seen & (1 << c)) !== 0 ? [[colors[c]!, `terrain.${id}`]] : []));
}
