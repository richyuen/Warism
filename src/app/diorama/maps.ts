/**
 * The diorama's maps (ADR-1268): a kind of country and a seed make one (`terrain.ts`). Pure: no page, no model.
 */
import type { Land } from './land';
import { ALL_KINDS, makeCountry, MAP_KINDS, SET_PIECES, type Country, type Ground, type MapKind } from './terrain';

/** The fair kinds: the same for both sides; a seed picks among them, and a fair fight is measured on them. */
export const MAP_NAMES: readonly string[] = MAP_KINDS;
/** Every kind there is, the set pieces after the fair (ADR-1275). */
export const ALL_MAPS: readonly string[] = ALL_KINDS;
export const isMap = (name: string): name is MapKind => ALL_MAPS.includes(name);

/**
 * The side that comes from the sea, if the battle is a landing: on a coast, the one that comes on a town held
 * (`src/sim/systems/amphibious.ts`: a landing is made on a shore, and is ashore at half its org).
 */
export const landingOf = (name: string, defender: 0 | 1 | null | undefined): 0 | 1 | null =>
  (SET_PIECES as readonly string[]).includes(name) && (defender === 0 || defender === 1) ? (defender === 0 ? 1 : 0) : null;

/** The country of a kind (and a seed: with none, the kind's first); `turned`: a set piece's sea in the east. */
export function countryOf(name: string, seed = 1, turned = false, ground?: Ground): Country {
  if (!isMap(name)) throw new Error(`no map ${name}`);
  return makeCountry(name, seed, false, turned, ground);
}

/** The land of a kind of country. */
export const landOf = (name: string, seed = 1, turned = false): Land => countryOf(name, seed, turned).land;

/** The kind of country a seed's battle is fought on: each in turn. */
export const mapOfSeed = (seed: number): string => MAP_NAMES[Math.abs(Math.trunc(seed)) % MAP_NAMES.length]!;
