/**
 * Where a battle is fought, as the game knows it, and the field that makes of it (ADR-1272): the province's terrain
 * (one of the game's twelve, `data/terrain.json`) and whether a river runs across the way. Each terrain has a kind of
 * country (`terrain.ts`); one with none of its own yet is fought on the nearest that is built, and says so (`exact`).
 * The game does not model a river's crossing (SPEC §5, "Not modelled"): `river` is the diorama's own, for the day it
 * does. Pure: no page.
 */
import terrainJson from '../../../data/terrain.json' with { type: 'json' };
import type { Climate, MapKind } from './terrain';

/** What the player's side does there: it comes on a place held, holds one, or the two meet. */
export type Stance = 'attack' | 'defend' | 'meeting';
export const STANCES: readonly Stance[] = ['meeting', 'defend', 'attack'];
export const CLIMATES: readonly Climate[] = ['temperate', 'dry', 'cold'];
/** What is built on the place: a village (every kind has one), a city across the field, or nothing (not made yet). */
export type Town = 'village' | 'city' | 'none';
export const TOWNS: readonly Town[] = ['village', 'city', 'none'];

export interface BattleSpec {
  /** The province's terrain: an id of `data/terrain.json`. */
  terrain: string;
  /** A river between the two sides. */
  river?: boolean;
  /** What stands there; with none named, a city on urban ground and a village elsewhere (ADR-1274). */
  town?: Town | undefined;
  /** The province's climate; with none named, its terrain's (dry for desert, cold for tundra and ice). */
  climate?: Climate | undefined;
  /** The attack comes from the sea: fought on the coast, whatever the terrain (not that terrain's own yet). */
  landing?: boolean | undefined;
  /** What the player's side does; with none named, the two meet (a landing: it attacks). */
  stance?: Stance | undefined;
}

export interface Field {
  map: MapKind;
  /** Whether the field is this place's own, or the nearest that is built. */
  exact: boolean;
  /** The climate the page dresses it in, or null: the kind's own. */
  climate: Climate | null;
  /** The battle the page sets on it (its `?battle=`). */
  battle: Stance;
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
  desert: ['desert', true],
  tundra: ['tundra', true],
  marsh: ['marsh', true],
  // Not made yet: the tundra stands for the ice.
  ice: ['tundra', false],
  // No land battle is fought on these in the game; a strait's stand-in is the river.
  crossing: ['meadow', false],
  water: ['meadow', false],
};
/** The terrains a river is made across: the open ones. Elsewhere it is not made yet, and the field says so. */
const RIVER_OVER: readonly string[] = ['plains', 'grassland'];

export const isSpecTerrain = (id: string): boolean => SPEC_TERRAINS.includes(id);

/** The climate a terrain brings where the place names none. */
const CLIMATE_OF: Readonly<Record<string, Climate>> = { desert: 'dry', tundra: 'cold', ice: 'cold' };

/** The field a battle's place makes. */
export function fieldOf(spec: BattleSpec): Field {
  const row = FIELDS[spec.terrain];
  if (!row || !isSpecTerrain(spec.terrain)) throw new Error(`no terrain ${spec.terrain}`);
  let map = row[0];
  let exact = row[1];
  if (spec.river) {
    if (RIVER_OVER.includes(spec.terrain)) map = 'meadow';
    else exact = false;
  }
  // A city is one kind of country whatever it stands on: the ground about it is not its terrain's yet. A place
  // with nothing built is not made: every kind has its village.
  const town = spec.town ?? (spec.terrain === 'urban' ? 'city' : 'village');
  if (town === 'city' && map !== 'city') {
    map = 'city';
    exact = false;
  } else if (town === 'village' && map === 'city') {
    map = 'ridge';
    exact = false;
  } else if (town === 'none') exact = false;
  let battle = spec.stance ?? 'meeting';
  if (spec.landing) {
    // The shore is one kind of country: plains by the sea. Someone lands and someone holds: no meeting.
    exact = RIVER_OVER.includes(spec.terrain) && !spec.river && (spec.town ?? 'village') === 'village';
    map = 'coast';
    if (battle === 'meeting') battle = 'attack';
  }
  return { map, exact, climate: spec.climate ?? CLIMATE_OF[spec.terrain] ?? null, battle };
}
