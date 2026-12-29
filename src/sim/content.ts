/**
 * What the sim, its worker and the tools read of a scenario beside its world (ADR-1408): its rules, what its AI builds,
 * its nation table, its towns' names and its map. One place asks which scenario it is; the rest ask here.
 */
import type { Admin1Meta } from '../shared/admin1';
import type { ScenarioId } from '../shared/protocol';
import type { BuildMix } from './ai/economic';
import type { TemplateDef } from './data/oob';
import { redrawnMeta } from './data/redraw';
import type { NationDef } from './data/schemas';
import type { EarthScenario } from './earthWorld';
import { BUILD_MIX_1805, SCENARIO_1805, TEMPLATES_1805 } from './scenario1805';
import { BUILD_MIX_1848, SCENARIO_1848, TEMPLATES_1848 } from './scenario1848';
import { BUILD_MIX_1938, SCENARIO_1938, TEMPLATES_1938 } from './scenario1938';
import { NATIONS_1938H } from './scenario1938h';
import type { ScenarioRules } from './world';

export interface ScenarioContent {
  /** Its units, templates and techs as the sim reads them; a world of it has them, but for the count of nations its table names. */
  rules: ScenarioRules;
  /** Every template of its rules as its files have it, by its index in them. */
  templates: readonly TemplateDef[];
  /** What the economic AI builds. */
  mix: BuildMix;
  /** Its nation table, by nation id - 1; empty where the nations are made in code or by the seed: they are named in the world. */
  nations: readonly NationDef[];
  /** The name of each town by its row of the scenario's cities.json (`cities.def`). */
  towns: readonly string[];
  /** What its world is built from (`earthWorld.ts`); none where the nations are not a table's. */
  earth?: EarthScenario;
}

const of = (earth: EarthScenario, templates: readonly TemplateDef[], mix: BuildMix, nations: readonly NationDef[] = earth.nations): ScenarioContent => ({ rules: earth.rules, templates, mix, nations, towns: earth.cities.map((c) => c.name), earth });
const HISTORY = of(SCENARIO_1938, TEMPLATES_1938, BUILD_MIX_1938);
/** 1938's units and towns with nations of no table's: the random world's (and what the toy world is told by). */
const { earth: _, ...unnamed } = HISTORY;
const UNNAMED: ScenarioContent = { ...unnamed, nations: [] };

const CONTENT: Record<ScenarioId, ScenarioContent> = {
  toy: UNNAMED,
  '1938': HISTORY,
  '1938h': of(SCENARIO_1938, TEMPLATES_1938, BUILD_MIX_1938, NATIONS_1938H),
  '1848': of(SCENARIO_1848, TEMPLATES_1848, BUILD_MIX_1848),
  '1805': of(SCENARIO_1805, TEMPLATES_1805, BUILD_MIX_1805),
  random: UNNAMED,
};

export function contentOf(scenario: ScenarioId): ScenarioContent {
  return CONTENT[scenario];
}

/** The table of the provinces of a scenario's worlds, by id - 1: the map's own (`admin1-meta`), or the scenario's, drawn out of them (ADR-1409). */
export function provincesOf(scenario: ScenarioId, meta: readonly Admin1Meta[]): readonly Admin1Meta[] {
  const redraw = CONTENT[scenario].earth?.redraw;
  return redraw ? redrawnMeta(meta, redraw) : meta;
}
