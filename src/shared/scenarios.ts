/**
 * Scenario map geometry known to both the sim and the main thread (the view needs the map
 * size before the first snapshot). Read from `data/scenarios/<id>/scenario.json` and its map's
 * `data/maps/<id>/map.json` (PLAN 1.1; both validated by tests/unit/data-schemas.test.ts).
 */
import type { Arm } from './arms';
import { dayOfIso } from './calendar';
import type { ScenarioId } from './protocol';
import toyMap from '../../data/maps/toy/map.json' with { type: 'json' };
import toyScenario from '../../data/scenarios/toy/scenario.json' with { type: 'json' };
import earthMap from '../../data/maps/earth/map.json' with { type: 'json' };
import scenario1938 from '../../data/scenarios/1938/scenario.json' with { type: 'json' };
import scenario1938h from '../../data/scenarios/1938h/scenario.json' with { type: 'json' };
import nations1938h from '../../data/scenarios/1938h/nations.json' with { type: 'json' };
import scenario1848 from '../../data/scenarios/1848/scenario.json' with { type: 'json' };
import nations1848 from '../../data/scenarios/1848/nations.json' with { type: 'json' };
import scenarioRandom from '../../data/scenarios/random/scenario.json' with { type: 'json' };
import nations1938 from '../../data/scenarios/1938/nations.json' with { type: 'json' };
import diplomacy1938 from '../../data/scenarios/1938/diplomacy.json' with { type: 'json' };
import heroes1938 from '../../data/scenarios/1938/heroes.json' with { type: 'json' };

/** How many nations a random world may start with, and how many it has when none is asked for (PLAN 2.16). */
export const RANDOM_NATIONS = { min: 2, max: 200, default: 60 } as const;

export interface ScenarioGeometry {
  w: number;
  h: number;
  kmPerCell: number;
  wrapX: boolean;
  /** The size's cells to a cell of the map's default size (ADR-417): 0.5 at S, 1 at M, 2 at L. */
  scale: number;
  /** The part of the map the camera keeps to, in the size's cells: west, north, east, south (ROADMAP R522); none: all of it. */
  part?: readonly [number, number, number, number];
  /** The place the page opens on, in the size's cells; none: the middle of what is shown. */
  at?: readonly [number, number];
}

/** What the main thread needs about a scenario before the first snapshot. */
export interface ScenarioInfo {
  geometry: ScenarioGeometry;
  /** Start date as days since 1970-01-01 (shared/calendar). */
  startDay: number;
  /** i18n keys of the scenario's name and description, and of its map's name (title screen, PLAN 1.43). */
  nameKey: string;
  descKey: string;
  mapNameKey: string;
  /** Nations alive at the start. */
  nations: number;
  /** Where the player says how many nations there are (the random world): the numbers to choose from. */
  nationsRange?: { min: number; max: number; default: number };
  /** Not offered on the title screen: it opens by its URL only (`?scenario=<id>`). */
  hidden: boolean;
  /**
   * The tags of the scenario's nation table by nation id - 1; none where the nations are made in
   * code (the toy world) or by the seed (the random world). A nation with a tag has the name and
   * the flag its scenario gives it (PLAN 2.16b).
   */
  nationTags: readonly string[];
  /** The tags of those alive at the start (R278: the nations a player may start as). */
  livingTags: readonly string[];
  /** Its map's sizes (PLAN 7.1b8): the new-game picker's, when there is more than one. */
  sizes: readonly MapSize[];
  /** The size it is at unless a game asks another. */
  defaultSize: string;
  /** It starts with alliances or wars (PLAN 7.182): the new-game form offers to draw them by the seed. */
  diplomacy: boolean;
  /** It has a roster of heroes (PLAN 7.184d, `data/scenarios/1938/heroes.json`): the new-game form offers them. */
  heroes: boolean;
  /**
   * Its seed, the same every game (the historical track, ROADMAP R62a): the new-game form offers neither the seed nor
   * an option, and a game's URL cannot change them.
   */
  fixedSeed?: number;
  /** A replay of history's last year (ROADMAP R83a, `endDate`): the title's list names the card by its period. */
  endYear?: number;
  /** The arms its time has not got (ROADMAP R522): its page shows nothing of them. */
  without: readonly Arm[];
  /** Its guns fire black powder (ROADMAP R524): a shot leaves a white cloud at its muzzle (`FireFx.powder`). */
  powderSmoke: boolean;
}

/** A size of a map: its id and its cells across and down. */
export interface MapSize {
  id: string;
  w: number;
  h: number;
}

interface MapJson {
  nameKey: string;
  widthKm: number;
  sizes: { id: string; w: number; h: number }[];
  defaultSize: string;
}
interface ScenarioJson {
  nameKey: string;
  descKey: string;
  hidden?: boolean;
  size?: string;
  startDate: string;
  endDate?: string;
  seed?: number;
  /** West, north, east and south, and the place it opens on, in cells of the map's default size. */
  part?: number[];
  at?: number[];
  without?: string[];
  powderSmoke?: boolean;
  settings: { loopingMap: boolean };
}

function geometry(map: MapJson, scenario: ScenarioJson, sizeId = scenario.size ?? map.defaultSize): ScenarioGeometry {
  const size = map.sizes.find((s) => s.id === sizeId);
  if (!size) throw new Error(`map has no size '${sizeId}'`);
  const defaultSize = map.sizes.find((s) => s.id === map.defaultSize)!;
  const scale = size.w / defaultSize.w;
  const part = scenario.part?.map((v) => v * scale) as [number, number, number, number] | undefined;
  const at = scenario.at?.map((v) => v * scale) as [number, number] | undefined;
  return { w: size.w, h: size.h, kmPerCell: map.widthKm / size.w, wrapX: scenario.settings.loopingMap, scale, ...(part ? { part } : {}), ...(at ? { at } : {}) };
}

/** The sizes a scenario's map comes in, by id (S, M, L for the earth's: XL was dropped, ADR-419; the toy world's one). */
export function mapSizes(scenario: ScenarioId): readonly string[] {
  return MAPS[scenario][0].sizes.map((s) => s.id);
}

/** A scenario's geometry at size `size` of its map (PLAN 7.1b6); its own size when not given. */
export function geometryOf(scenario: ScenarioId, size?: string): ScenarioGeometry {
  const [map, json] = MAPS[scenario];
  return geometry(map, json, size ?? json.size ?? map.defaultSize);
}

const MAPS: Record<ScenarioId, readonly [MapJson, ScenarioJson]> = {
  toy: [toyMap, toyScenario],
  '1938': [earthMap, scenario1938],
  '1938h': [earthMap, scenario1938h],
  '1848': [earthMap, scenario1848],
  random: [earthMap, scenarioRandom],
};

export const SCENARIO_GEOMETRY: Record<ScenarioId, ScenarioGeometry> = {
  toy: geometry(toyMap, toyScenario),
  '1938': geometry(earthMap, scenario1938),
  '1938h': geometry(earthMap, scenario1938h),
  '1848': geometry(earthMap, scenario1848),
  random: geometry(earthMap, scenarioRandom),
};

/** A row of a scenario's nation table, as far as the page needs it: `alive` false, it has no land at the start. */
type NationRow = { tag: string; alive?: boolean };
const NATIONS_1938 = nations1938.nations as NationRow[];
const living = (table: readonly NationRow[]): NationRow[] => table.filter((n) => n.alive !== false);

/** `table`: the scenario's nations, none where they are made in code or by the seed; `nations`: how many are alive at the start. */
function info(id: ScenarioId, map: MapJson, scenario: ScenarioJson, table: readonly NationRow[], nations = living(table).length, diplomacy = false, heroes = false): ScenarioInfo {
  return {
    geometry: SCENARIO_GEOMETRY[id],
    startDay: dayOfIso(scenario.startDate),
    ...(scenario.endDate !== undefined ? { endYear: Number(scenario.endDate.slice(0, 4)) } : {}),
    nameKey: scenario.nameKey,
    descKey: scenario.descKey,
    mapNameKey: map.nameKey,
    nations,
    hidden: scenario.hidden === true,
    nationTags: table.map((n) => n.tag),
    livingTags: living(table).map((n) => n.tag),
    sizes: map.sizes.map((s) => ({ id: s.id, w: s.w, h: s.h })),
    defaultSize: scenario.size ?? map.defaultSize,
    diplomacy,
    heroes,
    without: (scenario.without ?? []) as Arm[],
    powderSmoke: scenario.powderSmoke === true,
    ...(scenario.seed !== undefined ? { fixedSeed: scenario.seed } : {}),
  };
}

export const SCENARIO_INFO: Record<ScenarioId, ScenarioInfo> = {
  // The toy world's two nations are code (src/sim/toy.ts), not a nations file.
  toy: info('toy', toyMap, toyScenario, [], 2),
  '1938': info('1938', earthMap, scenario1938, NATIONS_1938, undefined, diplomacy1938.alliances.length + diplomacy1938.wars.length > 0, heroes1938.heroes.length > 0),
  // The historical track (ROADMAP R62a): 1938's world and nations, its own appended after them, dormant at the start.
  '1938h': info('1938h', earthMap, scenario1938h, [...NATIONS_1938, ...nations1938h.nations], living(NATIONS_1938).length),
  // Europe on the eve of its revolutions (ROADMAP Batch 90): opened by its URL alone until it is whole.
  '1848': info('1848', earthMap, scenario1848, nations1848.nations),
  // Its nations are made by the seed (src/sim/randomWorld.ts); this is how many when none is asked for.
  random: { ...info('random', earthMap, scenarioRandom, [], RANDOM_NATIONS.default), nationsRange: RANDOM_NATIONS },
};

/**
 * The scenarios the title screen offers, in its order (PLAN 1.43). The historical replay is 1938's card's (R68c, the
 * user's decision of 2026-11-12: one card, a slider of years), not a scenario of its own on the list.
 */
export const LISTED_SCENARIOS: readonly ScenarioId[] = (['1938', 'random', 'toy'] as const).filter((id) => !SCENARIO_INFO[id].hidden);

/**
 * Where a listed scenario's preview image is served, relative to the page (PLAN 1.43c): the
 * political map of its start, made by `npm run data -- --previews` (tools/data/preview.ts).
 */
export function scenarioPreviewPath(id: ScenarioId): string {
  return `data/scenarios/${id}/preview.png`;
}

/** A `?scenario=` value as a scenario id; null for none or an unknown one (the title screen). */
export function scenarioIdOf(value: string | null): ScenarioId | null {
  return value !== null && Object.hasOwn(SCENARIO_INFO, value) ? (value as ScenarioId) : null;
}
