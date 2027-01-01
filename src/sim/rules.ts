/**
 * A scenario's rules from its files (ADR-1408): its unit types, its templates of them and its tech tree, turned into
 * what the sim reads by index (`ScenarioRules`) and the economy's tables. Each scenario has its own files; the code is
 * one. A unit, a template and a tech are saved by their index in the files' order, so a file is only ever added to at
 * its end.
 */
import combatJson from '../../data/combat.json' with { type: 'json' };
import { TERRAIN_IDS, type TerrainId } from '../shared/terrain';
import type { UnitTypeLook } from '../shared/unitLooks';
import { templateStrength, type TemplateDef, type UnitTypeLite } from './data/oob';
import { Mobility } from './nav/grid';
import type { EconomyTables } from './systems/economy';
import { PRODUCTION_COST_SCALE, SHIP_TIME_SCALE, TRAIN_TIME_SCALE } from './systems/production';
import { MAX_TECHS, techClosure, type TechRule } from './tech';
import { Domain, type DomainId, type ScenarioRules } from './world';

export type UnitDef = UnitTypeLite & {
  mobility: string;
  techReq?: string;
  hero?: true;
  look?: UnitTypeLook;
  cost: { gold: number; manpower: number; days: number };
  upkeep: { gold: number };
  stats: { soft: number; hard: number; armor: number; piercing: number; hpPerUnit: number; aa: number; defense: number; fuelPerHour: number; speed_kmh: number; range_km: number; detection: number; stealth: number; torpedo?: number; torpedo_km?: number; asw?: number; bomb_t?: number };
  terrainMods: Partial<Record<TerrainId, { atk: number; def: number; speed: number }>>;
};

/** A tech as its file has it. */
export interface TechRow {
  id: string;
  category: string;
  year: number;
  cost: { gold: number; days: number };
  prereqs: string[];
  early?: Record<string, number>;
  per?: 'men' | 'land';
  arm?: 'foot' | 'guns' | 'ships';
  rail?: true;
  modifiers?: { landAttack?: number; siege?: number };
}

export interface RuleFiles {
  units: readonly UnitDef[];
  templates: readonly TemplateDef[];
  techs: readonly TechRow[];
  /** The template of the wing each carrier of a fleet carries, by its id; none, a carrier carries none. */
  carrierWing?: string;
  /** Nations 1..n are named by the scenario's nation table. */
  namedNations: number;
  /** Their tags, where a tech has a year of its own for one of them (`early`, ROADMAP R559). */
  tags?: readonly string[];
}

/** A scenario's rules, and a tech's index, its bit in a nation's state, by its id. */
export interface BuiltRules {
  rules: ScenarioRules;
  techIndex: ReadonlyMap<string, number>;
}

const SUPPORT = new Set(['art', 'at', 'aa']);
const DOMAINS: Record<string, DomainId> = Domain;
/** The arm of a unit class, as a bit: infantry 1, artillery 2, armour 4 (`ARM_ALL`), the AT guns 8 (`ARM_AT`). */
const ARM_OF_CLASS = new Map<string, number>([combatJson.combinedArms.arms.infantry, combatJson.combinedArms.arms.artillery, combatJson.combinedArms.arms.armour, combatJson.gunsOnGuns.shooter].flatMap((classes, i) => classes.map((c) => [c, 1 << i] as const)));

export function buildRules(files: RuleFiles): BuiltRules {
  const { units, templates } = files;
  const unitTypes = new Map(units.map((u) => [u.id, u]));
  const unitIndex = new Map(units.map((u, i) => [u.id, i]));
  const tankTypes = new Set(units.filter((u) => u.class.startsWith('armor')).map((u) => u.id));
  const upkeepOfElements = (t: TemplateDef, only?: ReadonlySet<string>): number => t.elements.reduce((s, e) => s + (only && !only.has(e.type) ? 0 : unitTypes.get(e.type)!.upkeep.gold * e.count), 0);
  // Upkeep, full strength and the tanks' share of the upkeep, per template index.
  const tables: EconomyTables = {
    templateUpkeep: templates.map((t) => upkeepOfElements(t)),
    templateStrength: templates.map((t) => templateStrength(t, unitTypes).men),
    templateArmour: templates.map((t) => upkeepOfElements(t, tankTypes) / (upkeepOfElements(t) || 1)),
  };
  if (files.techs.length > MAX_TECHS) throw new Error(`${files.techs.length} techs: a nation's techs are ${MAX_TECHS} bits`);
  const techIndex = new Map(files.techs.map((t, i) => [t.id, i]));
  const nationOf = (tag: string): number => {
    const i = files.tags?.indexOf(tag) ?? -1;
    if (i < 0) throw new Error(`a tech has a year for '${tag}', no nation of the table`);
    return i + 1;
  };
  const techs: readonly TechRule[] = files.techs.map((t) => ({
    id: t.id,
    year: t.year,
    prereqs: t.prereqs.map((p) => techIndex.get(p)!),
    category: t.category,
    gold: t.cost.gold,
    days: t.cost.days,
    ...(t.early ? { early: new Map(Object.entries(t.early).map(([tag, year]) => [nationOf(tag), year])) } : {}),
    ...(t.per ? { per: t.per } : {}),
    ...(t.arm ? { arm: t.arm } : {}),
    ...(t.rail ? { rail: true as const } : {}),
    ...(files.tags && t.modifiers?.landAttack ? { arms: t.modifiers.landAttack } : {}),
    ...(files.tags && t.modifiers?.siege ? { siege: t.modifiers.siege } : {}),
  }));
  const carrierWing = files.carrierWing === undefined ? undefined : templates.find((t) => t.id === files.carrierWing)!;
  /**
   * What the air groups of template `t`'s carriers cost in gold (PLAN 7.137): a carrier wing's for each carrier, in the
   * carrier group's price, since it is delivered with them. Not their manpower: a fleet's is its crews (its strength).
   */
  const airGroupsGold = (t: TemplateDef): number => {
    if (!carrierWing) return 0;
    const carriers = t.elements.reduce((s, e) => s + (unitTypes.get(e.type)!.class === 'cv' ? e.count : 0), 0);
    return carriers * carrierWing.elements.reduce((s, e) => s + unitTypes.get(e.type)!.cost.gold * e.count, 0);
  };
  /**
   * A formation moves like its slowest manoeuvre element (infantry, cavalry, motorised, mechanised,
   * armour): foot if any walks, else tracked if any is tracked, else motor. Support guns (artillery,
   * AT, AA) are towed or carried by the formation's own transport, so they do not slow it. The same
   * elements give it its share of that speed on each ground (PLAN 3.3b): the least of theirs.
   * A fleet (PLAN 4.2a) sails at the pace of its slowest ship; its mobility class is the land
   * grid's and is not read.
   */
  const templateMobility = (t: TemplateDef): { domain: DomainId; mobility: number; speedKmh: number; terrainSpeed: number[]; fuel: number } => {
    const all = t.elements.map((e) => unitTypes.get(e.type)!);
    const domain = DOMAINS[all[0]!.domain]!;
    if (all.some((u) => DOMAINS[u.domain] !== domain)) throw new Error(`template ${t.id}: units of more than one domain`);
    const manoeuvre = all.filter((u) => !SUPPORT.has(u.class));
    const els = manoeuvre.length > 0 ? manoeuvre : all;
    const mobility = els.some((u) => u.mobility === 'foot') ? Mobility.foot : els.some((u) => u.mobility === 'tracked') ? Mobility.tracked : Mobility.motor;
    const fuel = t.elements.reduce((s, e) => s + unitTypes.get(e.type)!.stats.fuelPerHour * e.count, 0);
    const terrainSpeed = TERRAIN_IDS.map((g) => Math.min(...els.map((u) => u.terrainMods[g]?.speed ?? 1)));
    return { domain, mobility, speedKmh: Math.min(...els.map((u) => u.stats.speed_kmh)), terrainSpeed, fuel };
  };
  const rules: ScenarioRules = {
    namedNations: files.namedNations,
    tables,
    ...(carrierWing ? { carrierWing: templates.indexOf(carrierWing) } : {}),
    techs,
    units: units.map((u) => ({
      id: u.id,
      cls: u.class,
      ...(u.look ? { look: u.look } : {}),
      domain: DOMAINS[u.domain]!,
      size: u.elementSize,
      menPerUnit: u.cost.manpower / u.elementSize,
      soft: u.stats.soft,
      hard: u.stats.hard,
      armor: u.stats.armor,
      piercing: u.stats.piercing,
      hpPerUnit: u.stats.hpPerUnit,
      aa: u.stats.aa,
      defense: u.stats.defense,
      fuel: u.stats.fuelPerHour,
      rangeKm: u.stats.range_km,
      detection: u.stats.detection,
      stealth: u.stats.stealth,
      torpedo: u.stats.torpedo ?? 0,
      torpedoKm: u.stats.torpedo_km ?? 0,
      asw: u.stats.asw ?? 0,
      bombT: u.stats.bomb_t ?? 0,
      terrainAtk: TERRAIN_IDS.map((t) => u.terrainMods[t]?.atk ?? 1),
      terrainDef: TERRAIN_IDS.map((t) => u.terrainMods[t]?.def ?? 1),
      arm: ARM_OF_CLASS.get(u.class) ?? 0,
    })),
    templates: templates.map((t) => ({
      id: t.id,
      ...templateMobility(t),
      ...(t.elements.some((e) => unitTypes.get(e.type)!.hero === true) ? { hero: true as const } : {}),
      ...(t.rising ? { rising: true as const } : {}),
      elements: t.elements.map((e) => ({ unit: unitIndex.get(e.type)!, count: e.count })),
      techs: techClosure(
        techs,
        t.elements.flatMap((e) => {
          const req = unitTypes.get(e.type)!.techReq;
          return req === undefined ? [] : [techIndex.get(req)!];
        }),
      ),
      gold: PRODUCTION_COST_SCALE * (t.elements.reduce((s, e) => s + unitTypes.get(e.type)!.cost.gold * e.count, 0) + airGroupsGold(t)),
      manpower: t.elements.reduce((s, e) => s + unitTypes.get(e.type)!.cost.manpower * e.count, 0),
      // A fleet's ships are built side by side in its nation's yards, each in its own days (PLAN 4.2e).
      days: (unitTypes.get(t.elements[0]!.type)!.domain === 'sea' ? SHIP_TIME_SCALE : TRAIN_TIME_SCALE) * Math.max(...t.elements.map((e) => unitTypes.get(e.type)!.cost.days)),
    })),
  };
  return { rules, techIndex };
}
