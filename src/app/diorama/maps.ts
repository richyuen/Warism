/**
 * The diorama's maps (ADR-1268): a kind of country and a seed make one (`terrain.ts`). Pure: no page, no model.
 */
import type { Land } from './land';
import { makeCountry, MAP_KINDS, type Country, type MapKind } from './terrain';

export const MAP_NAMES: readonly string[] = MAP_KINDS;
export const isMap = (name: string): name is MapKind => (MAP_KINDS as readonly string[]).includes(name);

/** The country of a kind (and a seed: with none, the kind's first). */
export function countryOf(name: string, seed = 1): Country {
  if (!isMap(name)) throw new Error(`no map ${name}`);
  return makeCountry(name, seed);
}

/** The land of a kind of country. */
export const landOf = (name: string, seed = 1): Land => countryOf(name, seed).land;

/** The kind of country a seed's battle is fought on: each in turn. */
export const mapOfSeed = (seed: number): string => MAP_NAMES[Math.abs(Math.trunc(seed)) % MAP_NAMES.length]!;
