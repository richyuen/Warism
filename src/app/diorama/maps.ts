/**
 * The diorama's maps (ADR-1266): the account of each piece of country that `tools/diorama/build_assets.py` writes
 * beside its model (`models/land-*.json`), read once. Pure: no page, no model.
 */
import { decodeLand, type Land, type LandFile } from './land';
import meadow from './models/land-meadow.json' with { type: 'json' };
import ridge from './models/land-ridge.json' with { type: 'json' };

const FILES: Readonly<Record<string, LandFile>> = { meadow: meadow as unknown as LandFile, ridge: ridge as unknown as LandFile };

export const MAP_NAMES: readonly string[] = Object.keys(FILES);
export const isMap = (name: string): boolean => FILES[name] !== undefined;

const made = new Map<string, Land>();

/** The land of a map, by its name. */
export function landOf(name: string): Land {
  const had = made.get(name);
  if (had) return had;
  const file = FILES[name];
  if (!file) throw new Error(`no map ${name}`);
  const land = decodeLand(file);
  made.set(name, land);
  return land;
}

/** The map a seed's battle is fought on: each in turn. */
export const mapOfSeed = (seed: number): string => MAP_NAMES[Math.abs(Math.trunc(seed)) % MAP_NAMES.length]!;
