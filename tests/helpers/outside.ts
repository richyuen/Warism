import { xxhash32View } from '../../src/sim/core/hash';
import type { World } from '../../src/sim/world';

// What two worlds made in two ways are compared by besides their state's hash (ADR-279, ADR-1407).

/** Caches derived from the state (a load drops them; rebuilt on demand) and the drawing's version counters. */
const DERIVED = new Set(['navStale', 'elementIndex', 'cellPoints', 'seaPoints', 'seaPointSearches', 'inland', 'nav', 'sea', 'portSea', 'lanes', 'contacts', 'frontier', 'frontierMask', 'frontierBlocks', 'held', 'land', 'border', 'stepWays', 'stepWaysGrid', 'deployed', 'deployedBefore', 'flipping', 'terrainVersion', 'citiesVersion', 'namesVersion', 'flagsVersion', 'out', 'rng']);

/** The world's fields outside its saved parts, but the derived ones: a typed array by its hash, the map data by identity. */
export function outside(w: World): Record<string, unknown> {
  const parts = new Set<unknown>(w.parts());
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(w)) {
    if (parts.has(v) || DERIVED.has(k)) continue;
    out[k] = v instanceof Map ? [...v] : v instanceof Set ? [...v] : ArrayBuffer.isView(v) ? `${(v as Uint8Array).length}:${xxhash32View(v)}` : v;
  }
  return out;
}
