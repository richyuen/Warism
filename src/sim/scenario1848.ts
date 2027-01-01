/**
 * Europe on 1 January 1848 (ROADMAP R519, ADR-1409): its files, its rules, and what `earthWorld.ts` builds its world of.
 * The states of the time stand on provinces of the time, inside the map's window on Europe; the peoples without a state
 * are in the table too, not alive, with the provinces that are theirs (`cores`). Its units are its own: foot, horse, guns
 * and ships of sail and steam; no aircraft, no armour. Its techs are the inventions of the century (ROADMAP R559), none of which anybody has at the start.
 */
import cities1848 from '../../data/scenarios/1848/cities.json' with { type: 'json' };
import diplomacy1848 from '../../data/scenarios/1848/diplomacy.json' with { type: 'json' };
import economy1848 from '../../data/scenarios/1848/economy.json' with { type: 'json' };
import fleets1848 from '../../data/scenarios/1848/fleets.json' with { type: 'json' };
import fortresses1848 from '../../data/scenarios/1848/fortresses.json' with { type: 'json' };
import nations1848 from '../../data/scenarios/1848/nations.json' with { type: 'json' };
import oob1848 from '../../data/scenarios/1848/oob.json' with { type: 'json' };
import ownership1848 from '../../data/scenarios/1848/ownership.json' with { type: 'json' };
import ports1848 from '../../data/scenarios/1848/ports.json' with { type: 'json' };
import provinces1848 from '../../data/scenarios/1848/provinces.json' with { type: 'json' };
import commanders1848 from '../../data/scenarios/1848/commanders.json' with { type: 'json' };
import risings1848 from '../../data/scenarios/1848/risings.json' with { type: 'json' };
import scenario1848 from '../../data/scenarios/1848/scenario.json' with { type: 'json' };
import unions1848 from '../../data/scenarios/1848/unions.json' with { type: 'json' };
import warfare1848 from '../../data/scenarios/1848/warfare.json' with { type: 'json' };
import inventions from '../../data/tech/century.json' with { type: 'json' };
import templatesLand from '../../data/templates/land1848.json' with { type: 'json' };
import templatesSea from '../../data/templates/sea1848.json' with { type: 'json' };
import unitsLand from '../../data/units/land1848.json' with { type: 'json' };
import unitsSea from '../../data/units/sea1848.json' with { type: 'json' };
import type { BuildMix } from './ai/economic';
import type { CityDef } from './data/cities';
import type { FleetGroup } from './data/fleets';
import type { OobGroup, TemplateDef } from './data/oob';
import type { OwnershipRules } from './data/ownership';
import type { PortRules } from './data/ports';
import type { ProvinceRedraw } from './data/redraw';
import type { CommandersFile, DiplomacyFile, FortressFile, NationDef, RisingsFile, ScenarioMeta, UnionsFile, WarfareFile } from './data/schemas';
import type { EarthScenario } from './earthWorld';
import { buildRules, type TechRow, type UnitDef } from './rules';
import type { ScenarioRules } from './world';

export const NATIONS_1848 = nations1848.nations as unknown as NationDef[];
/** Every template of the rules, by its index: the land's, then the sea's. The first is what a rising puts in the field. */
export const TEMPLATES_1848: readonly TemplateDef[] = [...(templatesLand.templates as TemplateDef[]), ...(templatesSea.templates as TemplateDef[])];
export const UNITS_1848 = [...unitsLand.types, ...unitsSea.types] as unknown as readonly UnitDef[];
export const RULES_1848: ScenarioRules = buildRules({ units: UNITS_1848, templates: TEMPLATES_1848, techs: inventions.techs as unknown as TechRow[], namedNations: NATIONS_1848.length, tags: NATIONS_1848.map((n) => n.tag) }).rules;

const at = (id: string): number => TEMPLATES_1848.findIndex((t) => t.id === id);
/** What the economic AI builds. */
export const BUILD_MIX_1848: BuildMix = {
  infantry: at('line_division'),
  cadre: at('line_brigade'),
  motorised: at('line_division'),
  armour: [],
  fleets: { battle: at('line_squadron'), cruiser: at('frigate_squadron'), destroyer: at('steam_squadron'), transport: at('troopship_group'), ironclad: at('ironclad_squadron') },
};

export const SCENARIO_1848: EarthScenario = {
  id: '1848',
  startDate: scenario1848.startDate,
  size: scenario1848.size,
  settings: scenario1848.settings as ScenarioMeta['settings'],
  nations: NATIONS_1848,
  rules: RULES_1848,
  techs: new Map(),
  ownership: ownership1848 as unknown as OwnershipRules,
  redraw: provinces1848 as unknown as ProvinceRedraw,
  cities: cities1848.cities as unknown as CityDef[],
  ports: ports1848 as unknown as PortRules,
  economy: economy1848,
  diplomacy: diplomacy1848 as unknown as DiplomacyFile,
  oob: oob1848.groups as unknown as OobGroup[],
  garrisonsUntil: oob1848.garrisonsUntil,
  fleets: fleets1848.groups as unknown as FleetGroup[],
  wings: [],
  risings: (risings1848 as unknown as RisingsFile).risings,
  commanders: (commanders1848 as unknown as CommandersFile).commanders,
  // Its peoples do not take their ruler for their own in ten years, as 1938's rule has it (ADR-1411).
  coreYears: 50,
  // Small peaces, and wars for land one wants (ROADMAP Batch 91, ADR-1416).
  warfare: warfare1848 as unknown as WarfareFile,
  // Its fortress towns, which nobody takes in passing (ROADMAP R528, ADR-1418).
  fortresses: (fortresses1848 as unknown as FortressFile).fortresses,
  // The states that may unite: Italy, Germany, Romania (ROADMAP R529, ADR-1419).
  unions: (unions1848 as unknown as UnionsFile).unions,
};
