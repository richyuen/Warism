/**
 * A sea battle the game hands over (ADR-1292, ADR-1293): its data (`src/shared/gameSeaBattle.ts`, made by the sim)
 * to what the diorama's sea fights, and to the address that carries it. Pure: no page.
 *
 * The player's side is the data's side 0 and comes from the west. What the diorama has no ship for is left out and
 * said. An element of several ships is so many ships; what it has taken is the first's.
 */
import { FLAG_H, FLAG_W } from '../../shared/flagPixels';
import type { FlagSpec } from '../../shared/flags';
import type { GameSeaBattle } from '../../shared/gameSeaBattle';
import { decodeRunsU32 } from '../../shared/mapImport';
import { stream } from './land';
import type { FleetSpec, SeaPlan } from './seaBattle';
import { HERO_SHIP_IDS, isAircraft, isShip, SAIL_UNITS } from './seaRules';

export interface SeaHandedOver {
  plan: SeaPlan;
  /** The world its ships are of, where that is not 1938's (ROADMAP R560). */
  world?: '1805' | '1848';
  seed: number;
  date: string;
  hour: number;
  place?: string;
  /** The sea's name (R387). */
  waters?: string;
  nations: readonly { tag: string; name?: string; flag?: FlagSpec; pixels?: Uint32Array; flies?: string }[];
  skipped: string[];
}

const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export function seaPlanOf(g: GameSeaBattle): SeaHandedOver {
  const skipped: string[] = [];
  const skip = (unit: string): void => void (skipped.includes(unit) || skipped.push(unit));
  const fleets = g.sides.map((side) =>
    side.fleets.map((f): FleetSpec | null => {
      const ships: { e: number; unit: string; wound: number }[] = [];
      for (const s of f.ships) {
        if (!isShip(s.unit)) {
          skip(s.unit);
          continue;
        }
        const n = Math.min(64, Math.max(0, Math.floor(num(s.ships, 0))));
        for (let k = 0; k < n; k++) ships.push({ e: s.e, unit: s.unit, wound: k === 0 ? Math.min(0.98, Math.max(0, num(s.wound, 0))) : 0 });
      }
      if (ships.length === 0) return null;
      const wings = (Array.isArray(f.wings) ? f.wings : []).filter((w) => {
        const ok = isAircraft(w.unit) && num(w.aircraft, 0) > 0;
        if (!ok) skip(w.unit);
        return ok;
      }).map((w) => ({ unit: w.unit, aircraft: w.aircraft }));
      return {
        id: f.id, template: f.template, nation: f.nation, came: Math.max(ships.length, Math.floor(num(f.came, ships.length))), km: Math.max(0, num(f.km, g.range)),
        attack: Math.min(4, Math.max(0, num(f.attack, 1))), defense: Math.min(4, Math.max(0.05, num(f.defense, 1))), ships, wings,
      };
    }).filter((f): f is FleetSpec => f !== null),
  );
  if (fleets[0]!.length === 0 || fleets[1]!.length === 0) throw new Error('a side has no ship the diorama can sail');
  const drawn = (runs: unknown): { pixels?: Uint32Array } => {
    if (!Array.isArray(runs) || !runs.every((n) => Number.isInteger(n))) return {};
    const pixels = decodeRunsU32(runs as number[], FLAG_W * FLAG_H);
    return pixels ? { pixels } : {};
  };
  const world = g.world === '1805' || g.world === '1848' ? g.world : undefined;
  return {
    ...(world ? { world } : {}),
    plan: { tags: [g.sides[0].tag, g.sides[1].tag], fleets: [fleets[0]!, fleets[1]!], range: Math.max(0, num(g.range, 20)) * (world ? SAIL_UNITS : 1) },
    seed: g.seed, date: g.date, hour: g.hour, skipped,
    ...(typeof g.place === 'string' && g.place !== '' ? { place: g.place } : {}),
    ...(typeof g.waters === 'string' && g.waters !== '' ? { waters: g.waters } : {}),
    nations: g.sides.map((s) => ({ tag: s.tag, ...(typeof s.name === 'string' ? { name: s.name } : {}), ...(Array.isArray(s.flag?.layers) ? { flag: s.flag! } : {}), ...drawn(s.pixels), ...(typeof s.flies === 'string' ? { flies: s.flies } : {}) })),
  };
}

/** The address that opens the diorama's sea on it: after the `#`, which no server is sent. */
export const seaAddressOf = (g: GameSeaBattle): string => `#sea=${encodeURIComponent(JSON.stringify(g))}`;

/** The sea battle an address carries (its part from the `#`, or its query), or null: none, or not one. */
export function seaBattleOfAddress(address: string): GameSeaBattle | null {
  const text = new URLSearchParams(address.replace(/^[#?]/, '')).get('sea');
  if (!text || text === '1') return null;
  try {
    const g = JSON.parse(text) as GameSeaBattle;
    if (!(g.v === 1 && g.sea === true && Array.isArray(g.sides) && g.sides.length === 2 && g.sides.every((s) => Array.isArray(s.fleets)))) return null;
    seaPlanOf(g);
    return g;
  } catch {
    return null;
  }
}

/** Whether an address asks for the sea: a battle of the game's, or the page's own. */
export const wantsSea = (hash: string, query: string): boolean => [hash, query].some((a) => new URLSearchParams(a.replace(/^[#?]/, '')).has('sea'));

/** The fleets' templates of the game (`data/templates/sea.json`), for a battle of the page's own. */
const SQUADRONS: Readonly<Record<string, readonly (readonly [string, number])[]>> = {
  battle_squadron: [['battleship', 4], ['cruiser_heavy', 2], ['cruiser_light', 2], ['destroyer', 8]],
  carrier_group: [['carrier', 2], ['cruiser_heavy', 2], ['destroyer', 6]],
  cruiser_squadron: [['cruiser_heavy', 2], ['cruiser_light', 2], ['destroyer', 4]],
  destroyer_flotilla: [['destroyer', 8]],
  submarine_flotilla: [['submarine', 8]],
  transport_group: [['transport', 12]],
};
export const SQUADRON_IDS: readonly string[] = Object.keys(SQUADRONS);
/** Those of 1805 and 1848 (`data/templates/sea1848.json`). */
const SAIL_SQUADRONS: Readonly<Record<string, readonly (readonly [string, number])[]>> = {
  line_squadron: [['ship_of_the_line', 4], ['frigate', 1], ['corvette', 2]],
  frigate_squadron: [['frigate', 3], ['corvette', 2]],
  steam_squadron: [['steam_frigate', 3], ['corvette', 1]],
  ironclad_squadron: [['ironclad', 3], ['steam_frigate', 1]],
  troopship_group: [['troopship', 12]],
};
export const SAIL_SQUADRON_IDS: readonly string[] = Object.keys(SAIL_SQUADRONS);

/** A battle of the page's own, by a seed: each side a battle squadron and two more groups drawn for it, and the hero asked for it (a fleet of the one ship, as in the game). In `world`, where it is of another time than 1938 (ROADMAP R560): a squadron of the line each and two more, with steam among them in 1848. */
export function sampleSea(seed: number, tags: readonly [string, string], heroes: readonly [string, string] = ['', ''], world?: '1805' | '1848'): GameSeaBattle {
  const next = stream(seed ^ 0x5ea);
  const more = world ? ['line_squadron', 'frigate_squadron', world === '1848' ? 'steam_squadron' : 'line_squadron'] : ['carrier_group', 'cruiser_squadron', 'destroyer_flotilla', 'submarine_flotilla', 'cruiser_squadron', 'destroyer_flotilla'];
  let e = 1;
  let id = 1;
  const fleet = (template: string, nation: string): GameSeaBattle['sides'][0]['fleets'][0] => {
    const ships = (world ? SAIL_SQUADRONS : SQUADRONS)[template]!.flatMap(([unit, n]) => Array.from({ length: n }, () => ({ e: e++, unit, ships: 1, wound: 0 })));
    return { id: id++, template, nation, came: ships.length, km: 30, attack: 1, defense: 1, ships, wings: template === 'carrier_group' ? [{ id: id++, unit: 'naval_bomber', aircraft: 24 }, { id: id++, unit: 'naval_bomber', aircraft: 24 }] : [] };
  };
  const side = (tag: string, k: 0 | 1): GameSeaBattle['sides'][0] => {
    const fleets = [world ? 'line_squadron' : 'battle_squadron', more[Math.floor(next() * more.length)]!, more[Math.floor(next() * more.length)]!].map((t) => fleet(t, tag));
    const hero = heroes[k];
    if (HERO_SHIP_IDS.includes(hero)) fleets.push({ id: id++, template: hero, nation: tag, came: 1, km: 30, attack: 1, defense: 1, ships: [{ e: e++, unit: hero, ships: 1, wound: 0 }], wings: [] });
    return { tag, nations: [tag], fleets };
  };
  const units: Record<string, number> = {};
  return { v: 1, sea: true, ...(world ? { world } : {}), tick: 0, date: `${world ?? '1938'}-06-01`, hour: 10, x: 0, y: 0, lat: 50, range: world ? 5 : 30, sides: [side(tags[0], 0), side(tags[1], 1)], units, seed };
}
