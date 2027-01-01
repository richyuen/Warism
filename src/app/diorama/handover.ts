/**
 * A battle the game hands over (ADR-1279): its data (`src/shared/gameBattle.ts`, made by the sim) to what the
 * diorama fights, and to the address that carries it. Pure: no page.
 *
 * The player's side is the data's side 0 and fights from the west. A side of several nations fights under the
 * flag of the one with the most men. What the diorama cannot field is left out and said: a unit that is not of
 * the land's data, a formation with nothing left of what it can field, an aircraft that is not of the air's.
 */
import { FLAG_H, FLAG_W } from '../../shared/flagPixels';
import type { FlagSpec } from '../../shared/flags';
import { decodeRunsU32 } from '../../shared/mapImport';
import type { GameBattle, GameFormation } from '../../shared/gameBattle';
import type { Forces, FormationSpec, Wings } from './forces';
import { airRule, isNight, unitRule } from './rules';

/** The hour a battle handed over by night opens at. */
export const FIRST_LIGHT = 5;
import type { BattleSpec } from './spec';
import type { Edge, Ground } from './terrain';

export interface HandedOver {
  spec: BattleSpec;
  tags: readonly [string, string];
  forces: readonly [Forces, Forces];
  air: readonly [Wings, Wings];
  /** The world it is of, where that is not 1938's; what each side's men are worth there. */
  world?: '1805' | '1848';
  worth?: readonly [number, number];
  seed: number;
  /** The place's own ground (ADR-1290): its seed (the same place, the same field) and what its country makes of it. */
  ground?: { seed: number } & Ground;
  date: string;
  hour: number;
  /** The city the battle is called by, where the game named one. */
  place?: string;
  /** Each side's nation as the game names it, and the flag of one founded there. */
  nations: readonly { tag: string; name?: string; flag?: FlagSpec; pixels?: Uint32Array; flies?: string }[];
  /** What was left out, for the page to say. */
  skipped: string[];
}

/**
 * What a side's men may be worth at the most and the least: the page is not to be sent an army that cannot lose. (Breech-loaders and guns of steel make a man of 1878 worth 2.85 of one of 1848's,
 * ROADMAP R559, and whoever leads him more.)
 */
const WORTH_MOST = 5;
const worthOf = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(WORTH_MOST, Math.max(1 / WORTH_MOST, v)) : 1);

const known = (id: string, rule: (id: string) => unknown): boolean => {
  try {
    rule(id);
    return true;
  } catch {
    return false;
  }
};

/** A flag drawn in the game, from its runs; nothing where they are not a whole flag's. */
function drawnOf(runs: unknown): { pixels?: Uint32Array } {
  if (!Array.isArray(runs) || !runs.every((n) => Number.isInteger(n))) return {};
  const pixels = decodeRunsU32(runs as number[], FLAG_W * FLAG_H);
  return pixels ? { pixels } : {};
}

/** The cells of the sea: open water, and a strait. */
const SEA: readonly string[] = ['water', 'crossing'];
/** The edges in the order one is taken where two have as much sea: a flank before a side's back. */
const EDGE_ORDER: readonly Edge[] = ['north', 'south', 'west', 'east'];
/** An edge is a shore with this many of the cells that way sea (of the three, or two where the fight runs askew). */
export const SHORE_CELLS = 2;
/** The most woods and hills the country about a place adds to its kind's own. */
export const MORE_WOODS = 6;
export const MORE_HILLS = 3;

/**
 * What a place makes of its field (ADR-1290): from the nine cells about it and the way the fight runs on the map.
 * The field's west is side 0's back, so the map is turned until side 0's men are to the west of side 1's; each of
 * the eight cells about the place then lies to an edge of the field, and an edge most of whose cells are sea is a
 * shore. The woods and the hills about it are so many more on the field. Nothing where the game gave no place.
 */
export function groundOf(g: Pick<GameBattle, 'ground' | 'around' | 'facing' | 'landing'>): ({ seed: number } & Ground) | undefined {
  if (typeof g.ground !== 'number' || !Number.isFinite(g.ground)) return undefined;
  const out: { seed: number } & Ground = { seed: Math.abs(Math.trunc(g.ground)) };
  const around = g.around;
  if (!Array.isArray(around) || around.length !== 9 || !around.every((t) => typeof t === 'string')) return out;
  let fx = Array.isArray(g.facing) && Number.isFinite(g.facing[0]) ? g.facing[0] : 0;
  let fy = Array.isArray(g.facing) && Number.isFinite(g.facing[1]) ? g.facing[1] : 0;
  const long = Math.hypot(fx, fy);
  // Standing as one: as the map lies, side 0 to the west.
  if (long < 1e-6) [fx, fy] = [1, 0];
  else [fx, fy] = [fx / long, fy / long];
  const sea: Record<Edge, number> = { west: 0, east: 0, north: 0, south: 0 };
  let woods = 0;
  let hills = 0;
  for (let k = 0; k < 9; k++) {
    if (k === 4) continue;
    const dx = (k % 3) - 1;
    const dy = Math.floor(k / 3) - 1;
    const t = around[k]!;
    if (t === 'forest') woods++;
    if (t === 'hills' || t === 'mountains') hills++;
    if (!SEA.includes(t)) continue;
    // Along the fight (east on the field), and across it (south on the field: the fight's way turned a quarter to its right).
    const along = dx * fx + dy * fy;
    const across = -dx * fy + dy * fx;
    // A corner cell lies to the edge it is more toward; one as much to both, to both by half.
    const a = Math.abs(along);
    const c = Math.abs(across);
    const share = Math.abs(a - c) < 1e-6 ? 0.5 : 1;
    if (a >= c - 1e-6) sea[along < 0 ? 'west' : 'east'] += share;
    if (c >= a - 1e-6) sea[across < 0 ? 'north' : 'south'] += share;
  }
  let shore: Edge | undefined;
  for (const e of EDGE_ORDER) if (sea[e] >= SHORE_CELLS && (shore === undefined || sea[e] > sea[shore])) shore = e;
  if (shore) out.shore = shore;
  // A side that fights from a beach has the sea at its back, whatever the cells about say, and its barges on it (ADR-1291).
  if (g.landing === 0 || g.landing === 1) {
    out.shore = g.landing === 0 ? 'west' : 'east';
    out.barges = true;
  }
  if (woods > 0) out.woods = Math.min(MORE_WOODS, woods);
  if (hills > 0) out.hills = Math.min(MORE_HILLS, Math.ceil(hills / 2));
  return out;
}

/** What the player's side does: it holds, it comes on, or the two meet; a side from a beach comes on, where neither holds. */
const stanceOf = (g: GameBattle): 'meeting' | 'defend' | 'attack' =>
  g.holder === 0 ? 'defend' : g.holder === 1 ? 'attack' : g.landing === 0 ? 'attack' : g.landing === 1 ? 'defend' : 'meeting';

/** What the diorama fights of a battle the game gave. */
export function planOf(g: GameBattle): HandedOver {
  const skipped: string[] = [];
  const formationOf = (f: GameFormation): FormationSpec | null => {
    const elements = f.elements.filter((e) => {
      const ok = known(e.unit, unitRule) && e.strength > 0;
      if (!ok && !skipped.includes(e.unit)) skipped.push(e.unit);
      return ok;
    });
    if (elements.length === 0) return null;
    return { id: f.id, template: f.template, org: Math.min(1, Math.max(0, f.org)), supply: Math.min(1, Math.max(0, f.supply)), elements, ...(f.arrives ? { arrives: f.arrives } : {}) };
  };
  const forces = g.sides.map((s) => s.formations.map(formationOf).filter((f): f is FormationSpec => f !== null));
  const air = g.sides.map((s) =>
    s.wings.filter((w) => {
      const ok = known(w.unit, airRule) && w.aircraft > 0;
      if (!ok && !skipped.includes(w.unit)) skipped.push(w.unit);
      return ok;
    }).map((w) => ({ id: w.id, template: w.template, unit: w.unit, aircraft: w.aircraft, ...(w.mission === 'patrol' ? { cover: true } : {}) })),
  );
  return {
    spec: { terrain: g.terrain, town: g.town, climate: g.climate, stance: stanceOf(g) },
    tags: [g.sides[0].tag, g.sides[1].tag],
    forces: [forces[0]!, forces[1]!],
    air: [air[0]!, air[1]!],
    ...(g.world === '1805' || g.world === '1848' ? { world: g.world, worth: [worthOf(g.sides[0].worth), worthOf(g.sides[1].worth)] as const } : {}),
    // A battle is fought by day or by night throughout: one handed over in the dark opens at first light.
    seed: g.seed, ...(groundOf(g) ? { ground: groundOf(g)! } : {}), date: g.date, hour: isNight(g.hour) ? FIRST_LIGHT : g.hour, skipped,
    ...(typeof g.place === 'string' && g.place !== '' ? { place: g.place } : {}),
    nations: g.sides.map((s) => ({ tag: s.tag, ...(typeof s.name === 'string' ? { name: s.name } : {}), ...(Array.isArray(s.flag?.layers) ? { flag: s.flag! } : {}), ...drawnOf(s.pixels), ...(typeof s.flies === 'string' ? { flies: s.flies } : {}) })),
  };
}

/** The address that opens the diorama on it: after the `#`, which no server is sent (a large battle is some kilobytes). */
export const addressOf = (g: GameBattle): string => `#game=${encodeURIComponent(JSON.stringify(g))}`;

/** The battle an address carries (its part from the `#`, or its query), or null: none, or not one. */
export function battleOfAddress(address: string): GameBattle | null {
  const text = new URLSearchParams(address.replace(/^[#?]/, '')).get('game');
  if (!text) return null;
  try {
    const g = JSON.parse(text) as GameBattle;
    if (!(g.v === 1 && Array.isArray(g.sides) && g.sides.length === 2 && typeof g.terrain === 'string')) return null;
    // One that cannot be planned is none.
    planOf(g);
    return g;
  } catch {
    return null;
  }
}
