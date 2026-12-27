/**
 * What the sim, its worker and the tools read of a scenario beside its world (ADR-1408): its rules, what its AI builds,
 * its nation table, its towns' names and its map. One place asks which scenario it is; the rest ask here.
 */
import cities1938 from '../../data/scenarios/1938/cities.json' with { type: 'json' };
import type { ScenarioAssets, ScenarioId } from '../shared/protocol';
import type { BuildMix } from './ai/economic';
import type { TemplateDef } from './data/oob';
import type { PoliticalMapInput } from './data/politicalMap';
import type { NationDef } from './data/schemas';
import { BUILD_MIX_1938, NATIONS_1938, politicalMapInput1938, RULES_1938, TEMPLATES_1938 } from './scenario1938';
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
  /** The inputs of its map's build chain at w×h; none where the nations are not a table's. */
  mapInput?: (assets: ScenarioAssets, w: number, h: number) => PoliticalMapInput;
}

const TOWNS_1938 = cities1938.cities.map((c) => c.name);
/** 1938's units and towns, which every world of them has: the replay's, the random world's (and what the toy world is told by). */
const of1938 = (nations: readonly NationDef[]): ScenarioContent => ({ rules: RULES_1938, templates: TEMPLATES_1938, mix: BUILD_MIX_1938, nations, towns: TOWNS_1938, ...(nations.length > 0 ? { mapInput: politicalMapInput1938 } : {}) });

const CONTENT: Record<ScenarioId, ScenarioContent> = {
  toy: of1938([]),
  '1938': of1938(NATIONS_1938),
  '1938h': of1938(NATIONS_1938H),
  random: of1938([]),
};

export function contentOf(scenario: ScenarioId): ScenarioContent {
  return CONTENT[scenario];
}
