/**
 * Where a battle is fought, as the game knows it, and the field that makes of it (ADR-1272): the province's terrain
 * (one of the game's twelve, `data/terrain.json`) and whether a river runs across the way. Each terrain has a kind of
 * country (`terrain.ts`); one with none of its own yet is fought on the nearest that is built, and says so (`exact`).
 * The game does not model a river's crossing (SPEC §5, "Not modelled"): `river` is the diorama's own, for the day it
 * does. Pure: no page.
 */
import terrainJson from '../../../data/terrain.json' with { type: 'json' };
import type { MapKind } from './terrain';

export interface BattleSpec {
  /** The province's terrain: an id of `data/terrain.json`. */
  terrain: string;
  /** A river between the two sides. */
  river?: boolean;
}

export interface Field {
  map: MapKind;
  /** Whether the field is this terrain's own, or the nearest that is built. */
  exact: boolean;
}

/** The game's terrains. */
export const SPEC_TERRAINS: readonly string[] = (terrainJson.terrain as readonly { id: string }[]).map((t) => t.id);

/** Each terrain's country: its own (true), or a stand-in until its own is made. */
const FIELDS: Readonly<Record<string, readonly [MapKind, boolean]>> = {
  plains: ['ridge', true],
  grassland: ['ridge', true],
  hills: ['ridge', true],
  forest: ['forest', true],
  mountains: ['pass', true],
  urban: ['city', true],
  // Not made yet: open country stands for the dry and the frozen, the river's valley for the wet.
  desert: ['ridge', false],
  tundra: ['ridge', false],
  ice: ['ridge', false],
  marsh: ['meadow', false],
  // No land battle is fought on these in the game; a strait's stand-in is the river.
  crossing: ['meadow', false],
  water: ['meadow', false],
};
/** The terrains a river is made across: the open ones. Elsewhere it is not made yet, and the field says so. */
const RIVER_OVER: readonly string[] = ['plains', 'grassland'];

export const isSpecTerrain = (id: string): boolean => SPEC_TERRAINS.includes(id);

/** The field a battle's place makes. */
export function fieldOf(spec: BattleSpec): Field {
  const row = FIELDS[spec.terrain];
  if (!row || !isSpecTerrain(spec.terrain)) throw new Error(`no terrain ${spec.terrain}`);
  if (spec.river) return RIVER_OVER.includes(spec.terrain) ? { map: 'meadow', exact: true } : { map: row[0], exact: false };
  return { map: row[0], exact: row[1] };
}
