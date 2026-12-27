/**
 * The 1938 world (PLAN 1.9a): its files, its rules, and the world `earthWorld.ts` builds of them. With the heroes of its
 * start, which no other scenario has.
 */
import cities1938 from '../../data/scenarios/1938/cities.json' with { type: 'json' };
import fleets1938 from '../../data/scenarios/1938/fleets.json' with { type: 'json' };
import ports1938 from '../../data/scenarios/1938/ports.json' with { type: 'json' };
import airbases1938 from '../../data/scenarios/1938/airbases.json' with { type: 'json' };
import air1938 from '../../data/scenarios/1938/air.json' with { type: 'json' };
import nations1938 from '../../data/scenarios/1938/nations.json' with { type: 'json' };
import oob1938 from '../../data/scenarios/1938/oob.json' with { type: 'json' };
import ownership1938 from '../../data/scenarios/1938/ownership.json' with { type: 'json' };
import scenario1938 from '../../data/scenarios/1938/scenario.json' with { type: 'json' };
import techAir from '../../data/tech/air.json' with { type: 'json' };
import techArmor from '../../data/tech/armor.json' with { type: 'json' };
import techElectronics from '../../data/tech/electronics.json' with { type: 'json' };
import techIndustry from '../../data/tech/industry.json' with { type: 'json' };
import techLand from '../../data/tech/land.json' with { type: 'json' };
import techNaval from '../../data/tech/naval.json' with { type: 'json' };
import techNuclear from '../../data/tech/nuclear.json' with { type: 'json' };
import techPostwar from '../../data/tech/postwar.json' with { type: 'json' };
import templatesLand from '../../data/templates/land.json' with { type: 'json' };
import templatesSea from '../../data/templates/sea.json' with { type: 'json' };
import templatesAir from '../../data/templates/air.json' with { type: 'json' };
import templatesHeroes from '../../data/templates/heroes.json' with { type: 'json' };
import unitsLand from '../../data/units/land.json' with { type: 'json' };
import unitsSea from '../../data/units/sea.json' with { type: 'json' };
import unitsAir from '../../data/units/air.json' with { type: 'json' };
import unitsHeroes from '../../data/units/heroes.json' with { type: 'json' };
import heroes1938 from '../../data/scenarios/1938/heroes.json' with { type: 'json' };
import diplomacy1938 from '../../data/scenarios/1938/diplomacy.json' with { type: 'json' };
import economy1938 from '../../data/scenarios/1938/economy.json' with { type: 'json' };
import type { ScenarioAssets } from '../shared/protocol';
import type { AirbaseRules } from './data/airbases';
import type { CityDef } from './data/cities';
import { placeFleets, type FleetGroup } from './data/fleets';
import type { OobGroup, TemplateDef } from './data/oob';
import type { OwnershipRules } from './data/ownership';
import type { PoliticalMapInput } from './data/politicalMap';
import { portWater, type PortRules } from './data/ports';
import type { DiplomacyFile, EconomyFile, NationDef, ScenarioMeta } from './data/schemas';
import type { WingGroup } from './data/wings';
import { createEarthWorld, earthSize, mapEarthWorld, mapInputOf, type EarthScenario, type EarthSize } from './earthWorld';
import { buildRules, type TechRow, type UnitDef } from './rules';
import type { EconomyTables } from './systems/economy';
import { placeHeroes, type HeroRow } from './systems/heroes';
import type { ScenarioRules, World } from './world';

export { keepWorldTemplates, START_ARMY_MONTHS, START_GOLD_MONTHS } from './earthWorld';

export const NATIONS_1938 = nations1938.nations as unknown as NationDef[];
export const TEMPLATES_LAND = templatesLand.templates as TemplateDef[];
export const TEMPLATES_SEA = templatesSea.templates as TemplateDef[];
export const TEMPLATES_AIR = templatesAir.templates as TemplateDef[];
/** The heroes' templates (PLAN 7.184): one element of one hero unit. */
export const TEMPLATES_HEROES = templatesHeroes.templates as TemplateDef[];
/**
 * Every template of the rules, by its index: the land's, then the sea's (PLAN 4.2a), then the
 * air's (PLAN 5.1b), then the heroes' (PLAN 7.184). A formation and an order are saved with it.
 */
export const TEMPLATES_1938: readonly TemplateDef[] = [...TEMPLATES_LAND, ...TEMPLATES_SEA, ...TEMPLATES_AIR, ...TEMPLATES_HEROES];
/** The heroes of the 1938 start (PLAN 7.184), on the option `heroes`: a sea hero at the water of `port`, a land hero at its nation's capital. */
export const HEROES_1938 = heroes1938.heroes as { nation: string; template: string; domain: 'land' | 'sea'; port?: string }[];
/** The unit types of the rules, by their index: the land's, then the sea's (PLAN 4.2a), then the air's (PLAN 5.1b), then the heroes' (PLAN 7.184). An element is saved with its type's index. */
const UNITS: readonly UnitDef[] = [...(unitsLand.types as unknown as UnitDef[]), ...(unitsSea.types as unknown as UnitDef[]), ...(unitsAir.types as unknown as UnitDef[]), ...(unitsHeroes.types as unknown as UnitDef[])];
/** Each carrier of a fleet of the start carries a wing of this template (PLAN 5.1d), and so does each carrier delivered (PLAN 7.137). */
export const CARRIER_WING = 'naval_bomber_group';
/**
 * The tech tree (PLAN 3.1a), the files in the order of the schema's categories, then the techs of 1955-70 (R71c,
 * ADR-994: `postwar.json`, of every category, last so that no older tech's bit moves). A tech's place
 * here is its bit in a nation's state: a tech put in before the last one moves the bits of
 * those after it, and a save from before then means other techs by them.
 */
const TECH_DEFS = [techIndustry, techLand, techArmor, techNaval, techAir, techElectronics, techNuclear, techPostwar].flatMap((f) => f.techs as TechRow[]);
const BUILT = buildRules({ units: UNITS, templates: TEMPLATES_1938, techs: TECH_DEFS, carrierWing: CARRIER_WING, namedNations: NATIONS_1938.length });
export const RULES_1938: ScenarioRules = BUILT.rules;
/** Template tables for the economy (upkeep, full strength and the tanks' share of the upkeep per template index). */
export const ECONOMY_TABLES_1938: EconomyTables = RULES_1938.tables;
/** The id of each unit type by its index in `RULES_1938.units` (its name is the i18n key `unit.<id>`). */
export const UNIT_IDS_1938: readonly string[] = RULES_1938.units.map((u) => u.id);
/** Template indices of the economic AI's build mix (PLAN 1.26). */
export const BUILD_MIX_1938 = {
  infantry: TEMPLATES_LAND.findIndex((t) => t.id === 'infantry_div'),
  cadre: TEMPLATES_LAND.findIndex((t) => t.id === 'infantry_div_cadre'),
  motorised: TEMPLATES_LAND.findIndex((t) => t.id === 'motorised_div'),
  armour: ['mbt_div', 'heavy_panzer_div', 'panzer_div_2', 'panzer_div'].map((id) => TEMPLATES_LAND.findIndex((t) => t.id === id)),
  fleets: {
    battle: TEMPLATES_1938.findIndex((t) => t.id === 'battle_squadron'),
    cruiser: TEMPLATES_1938.findIndex((t) => t.id === 'cruiser_squadron'),
    destroyer: TEMPLATES_1938.findIndex((t) => t.id === 'destroyer_flotilla'),
    transport: TEMPLATES_1938.findIndex((t) => t.id === 'transport_group'),
    carrier: TEMPLATES_1938.findIndex((t) => t.id === 'carrier_group'),
  },
  wings: {
    fighter: TEMPLATES_1938.findIndex((t) => t.id === 'fighter_group'),
    tactical: TEMPLATES_1938.findIndex((t) => t.id === 'tactical_bomber_group'),
    strategic: TEMPLATES_1938.findIndex((t) => t.id === 'strategic_bomber_group'),
  },
};
/** Tech indices the nation table gives a nation at the start, by nation id. */
const GIVEN_TECHS_1938 = new Map(NATIONS_1938.flatMap((n, i) => (n.techs ? [[i + 1, n.techs.map((t) => BUILT.techIndex.get(t)!)] as const] : [])));

/** Map size of the 1938 scenario (M by default), and its cells to a cell of the default size (`World.sizeScale`). */
export const SIZE_1938 = earthSize(scenario1938.size);

/** The 1938 map at size `id` of the earth map (PLAN 7.1b6); the scenario's own when not given. */
export function size1938(id?: string): EarthSize {
  return id === undefined ? SIZE_1938 : earthSize(id);
}

export const TAGS_1938 = NATIONS_1938.map((n) => n.tag);
/** The ports and naval bases of the 1938 scenario (PLAN 4.1c). */
export const PORTS_1938 = ports1938 as unknown as PortRules;
/** The airbases of the 1938 scenario (PLAN 5.1c). */
export const AIRBASES_1938 = airbases1938 as unknown as AirbaseRules;
/** The air forces of the 1938 start (PLAN 5.1d). */
export const AIR_1938 = air1938.groups as WingGroup[];
/** The fleets of the 1938 start (PLAN 4.2b). */
export const FLEETS_1938 = fleets1938.groups as unknown as FleetGroup[];

/** Each country's economy in 1938 (PLAN 1.9). */
export const ECONOMY_1938: EconomyFile = economy1938;

export const SCENARIO_1938: EarthScenario = {
  id: '1938',
  startDate: scenario1938.startDate,
  size: scenario1938.size,
  settings: scenario1938.settings as ScenarioMeta['settings'],
  nations: NATIONS_1938,
  rules: RULES_1938,
  techs: GIVEN_TECHS_1938,
  ownership: ownership1938 as unknown as OwnershipRules,
  cities: cities1938.cities as unknown as CityDef[],
  ports: PORTS_1938,
  airbases: AIRBASES_1938,
  economy: ECONOMY_1938,
  diplomacy: diplomacy1938 as DiplomacyFile,
  oob: oob1938.groups as unknown as OobGroup[],
  fleets: FLEETS_1938,
  wings: AIR_1938,
};

/** Inputs of the 1938 map build chain at w×h (shared by the sim world and the worker's views). */
export function politicalMapInput1938(assets: ScenarioAssets, w: number, h: number): PoliticalMapInput {
  return mapInputOf(SCENARIO_1938, assets, w, h);
}

export function createWorld1938(seed: number, assets: ScenarioAssets, size: EarthSize = SIZE_1938): World {
  return createEarthWorld(SCENARIO_1938, seed, assets, size);
}

/** A 1938 world without its start (`mapEarthWorld`; ROADMAP R511, ADR-1407). */
export function mapWorld1938(seed: number, assets: ScenarioAssets, size: EarthSize = SIZE_1938): World {
  return mapEarthWorld(SCENARIO_1938, seed, assets, size);
}

/**
 * The heroes of the 1938 start (PLAN 7.184), on the option `heroes`: after every other formation
 * and wing, so that with the option off no id moves. A sea hero at the water of its port, found as
 * a fleet of the start finds its own (`placeFleets`); a land hero at its nation's capital, on land.
 * A nation not alive has none. Returns the formations raised.
 */
export function addHeroes1938(world: World): number[] {
  const tags = TAGS_1938;
  const templateIndex = new Map(TEMPLATES_1938.map((t, i) => [t.id, i]));
  const nc = world.nations.cols;
  const { w, h, terrain } = world.cells;
  const wrapX = world.settings.loopingMap;
  const waterOf = new Map<string, number>();
  for (const p of world.ports) if (p.def >= 0) waterOf.set(PORTS_1938.ports[p.def]!.name, portWater(p, terrain, w, h, world.portReach, wrapX));
  const roster: HeroRow[] = [];
  for (const r of HEROES_1938) {
    const nation = tags.indexOf(r.nation) + 1;
    if (nation === 0 || nc.living[nation] !== 1) continue;
    const template = templateIndex.get(r.template)!;
    if (r.domain === 'sea') {
      const placed = placeFleets({ w, h, terrain, wrapX, tags, groups: [{ nation: r.nation, template: r.template, count: 1, port: r.port! }], waterOf, stands: (cell) => world.seaPoint(cell) !== null });
      if (placed.unplaced.length > 0) throw new Error(`heroes: ${r.template} at ${r.port} found no water`);
      const [x, y] = world.seaPoint(placed.fleets[0]!.cell)!;
      roster.push({ nation, template, x, y });
    } else {
      const [x, y] = world.standPoint(nc.capitalX[nation]!, nc.capitalY[nation]!);
      roster.push({ nation, template, x, y });
    }
  }
  return placeHeroes(world, roster);
}
