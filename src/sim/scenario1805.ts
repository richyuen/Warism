/**
 * Europe on 8 September 1805 (ROADMAP R534, ADR-1424), the day Austria marched into Bavaria: its files, its rules, and what `earthWorld.ts` builds
 * its world of, as 1848's (`scenario1848.ts`). The states of the time stand on provinces of the time; the peoples without a state are in the table
 * too, not alive, with the provinces that are theirs. Its arms are 1848's, whose muskets and smooth-bored guns they were, but for steam.
 */
import cities1805 from '../../data/scenarios/1805/cities.json' with { type: 'json' };
import commanders1805 from '../../data/scenarios/1805/commanders.json' with { type: 'json' };
import diplomacy1805 from '../../data/scenarios/1805/diplomacy.json' with { type: 'json' };
import economy1805 from '../../data/scenarios/1805/economy.json' with { type: 'json' };
import fleets1805 from '../../data/scenarios/1805/fleets.json' with { type: 'json' };
import fortresses1805 from '../../data/scenarios/1805/fortresses.json' with { type: 'json' };
import nations1805 from '../../data/scenarios/1805/nations.json' with { type: 'json' };
import oob1805 from '../../data/scenarios/1805/oob.json' with { type: 'json' };
import ownership1805 from '../../data/scenarios/1805/ownership.json' with { type: 'json' };
import ports1805 from '../../data/scenarios/1805/ports.json' with { type: 'json' };
import provinces1805 from '../../data/scenarios/1805/provinces.json' with { type: 'json' };
import risings1805 from '../../data/scenarios/1805/risings.json' with { type: 'json' };
import scenario1805 from '../../data/scenarios/1805/scenario.json' with { type: 'json' };
import warfare1805 from '../../data/scenarios/1805/warfare.json' with { type: 'json' };
import type { BuildMix } from './ai/economic';
import type { CityDef } from './data/cities';
import type { FleetGroup } from './data/fleets';
import type { OobGroup, TemplateDef } from './data/oob';
import type { OwnershipRules } from './data/ownership';
import type { PortRules } from './data/ports';
import type { ProvinceRedraw } from './data/redraw';
import type { CommandersFile, DiplomacyFile, FortressFile, NationDef, RisingsFile, ScenarioMeta, WarfareFile } from './data/schemas';
import type { EarthScenario } from './earthWorld';
import { buildRules, type UnitDef } from './rules';
import { TEMPLATES_1848, UNITS_1848 } from './scenario1848';
import type { ScenarioRules } from './world';

export const NATIONS_1805 = nations1805.nations as unknown as NationDef[];
/** The ships of 1848 that burn coal. */
const STEAM: readonly string[] = ['steam_frigate', 'ironclad'];
/** The foot that wears the bicorne (ROADMAP R537), as France's line did until its shako of 1806; its light foot has the shako, as all of 1848's. */
const BICORNES = ['line_infantry', 'conscript_infantry'];
/** 1848's arms without its steamers. */
export const UNITS_1805: readonly UnitDef[] = UNITS_1848.filter((u) => !STEAM.includes(u.id)).map((u) => (BICORNES.includes(u.id) ? { ...u, look: 'bicorne' } : u));
/** Every template of the rules, by its index: 1848's without its steamers. The first is what a rising puts in the field. */
export const TEMPLATES_1805: readonly TemplateDef[] = TEMPLATES_1848.filter((t) => !t.elements.some((e) => STEAM.includes(e.type)));
export const RULES_1805: ScenarioRules = buildRules({ units: UNITS_1805, templates: TEMPLATES_1805, techs: [], namedNations: NATIONS_1805.length }).rules;

const at = (id: string): number => TEMPLATES_1805.findIndex((t) => t.id === id);
/** What the economic AI builds. */
export const BUILD_MIX_1805: BuildMix = {
  infantry: at('line_division'),
  cadre: at('line_brigade'),
  motorised: at('line_division'),
  armour: [],
  fleets: { battle: at('line_squadron'), cruiser: at('frigate_squadron'), destroyer: at('frigate_squadron'), transport: at('troopship_group') },
};

export const SCENARIO_1805: EarthScenario = {
  id: '1805',
  startDate: scenario1805.startDate,
  size: scenario1805.size,
  settings: scenario1805.settings as ScenarioMeta['settings'],
  nations: NATIONS_1805,
  rules: RULES_1805,
  techs: new Map(),
  ownership: ownership1805 as unknown as OwnershipRules,
  redraw: provinces1805 as unknown as ProvinceRedraw,
  cities: cities1805.cities as unknown as CityDef[],
  ports: ports1805 as unknown as PortRules,
  economy: economy1805,
  diplomacy: diplomacy1805 as DiplomacyFile,
  oob: oob1805.groups as unknown as OobGroup[],
  garrisonsUntil: oob1805.garrisonsUntil,
  fleets: fleets1805.groups as unknown as FleetGroup[],
  wings: [],
  // As 1848's: its peoples do not take their ruler for their own in ten years (ADR-1411).
  coreYears: 50,
  warfare: warfare1805 as unknown as WarfareFile,
  risings: (risings1805 as unknown as RisingsFile).risings,
  commanders: (commanders1805 as unknown as CommandersFile).commanders,
  fortresses: (fortresses1805 as unknown as FortressFile).fortresses,
};
