/**
 * zod schemas for every JSON file under `data/` (PLAN 1.1, SPEC §3).
 *
 * - Objects are strict: an unknown key (usually a typo) is an error, not silently ignored.
 * - `DATA_FILES` maps each `data/` path to its schema. A file that matches no pattern is an error,
 *   so new data cannot skip validation.
 * - `validateDataSet` runs the per-file schemas, then the cross-file checks that a single schema
 *   cannot express: unique ids, references (techReq, prereqs, map, size), the tech graph being
 *   acyclic, and the terrain table being in enum order.
 * - Errors read `<file>: <path>: <message>`, e.g. `units/land.json: types[2].stats.speed_kmh:
 *   Invalid input: expected number, received string`.
 */
import { z } from 'zod';
import { ARMS, UNIT_ARMS } from '../../shared/arms';
import type { FlagLayer as FlagLayerT, FlagSpec } from '../../shared/flags';
import { TERRAIN_IDS } from '../../shared/terrain';
import { HATS, UNIT_TYPE_LOOKS } from '../../shared/unitLooks';
import { frameOf, GLOBE, unproject } from './projection';

// ── shared vocab ─────────────────────────────────────────────────────────────

/** Terrain classes in cell-layer enum order (SPEC §3.2): the array index is the u8 value. */
export { TERRAIN_IDS, type TerrainId } from '../../shared/terrain';

export const LAND_CLASSES = ['inf', 'art', 'at', 'aa', 'armor_l', 'armor_m', 'armor_h', 'mech', 'mot'] as const;
export const SEA_CLASSES = ['dd', 'cl', 'ca', 'bb', 'cv', 'ss', 'tp'] as const;
export const AIR_CLASSES = ['fighter', 'bomber_tac', 'bomber_str', 'cas', 'naval_bomber', 'transport_air', 'nuke_missile'] as const;
export const UNIT_CLASSES = [...LAND_CLASSES, ...SEA_CLASSES, ...AIR_CLASSES] as const;

export const MOBILITIES = ['foot', 'motor', 'tracked', 'ship', 'air'] as const;

/** Nation-level modifiers shared by traits, techs and buildings (fractions: 0.1 = +10%). */
export const MODIFIER_KEYS = [
  'income', 'industry', 'manpower', 'research', 'buildSpeed', 'supply', 'org', 'stability',
  'warExhaustion', 'revoltSuppression', 'landAttack', 'landDefense', 'armorAttack', 'navalAttack',
  'airAttack', 'airDefense', 'fortStrength', 'aaStrength', 'siege',
] as const;

export const BUILDING_IDS = ['industry', 'fort', 'airbase', 'port', 'navalBase', 'aa'] as const;
export const BUILDING_EFFECT_KEYS = [
  'industryOutput', 'defense', 'airCapacity', 'supplyThroughput', 'shipCapacity', 'shipRepair', 'aaStrength',
] as const;

export const COMBAT_EFFICIENCY_MODES = ['dynamic', 'progressive', 'static', 'locked', 'random'] as const;
export const GOVERNMENTS = ['democracy', 'fascism', 'communism', 'monarchy', 'authoritarian', 'colonial'] as const;
export const ARMS_OF_TECHS = ['foot', 'guns', 'ships'] as const;
export const TECH_CATEGORIES = ['industry', 'land', 'armor', 'naval', 'air', 'electronics', 'nuclear'] as const;

const id = z.string().regex(/^[a-z][a-z0-9_]*$/, 'ids are lower snake_case');
const key = z.string().regex(/^[a-z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/, 'i18n keys are dotted, e.g. unit.inf');
const color = z.string().regex(/^#[0-9a-f]{6}$/, 'colours are #rrggbb (lower case)');
const tag = z.string().regex(/^[A-Z]{3}$/, 'nation tags are three upper-case letters');
const nonNeg = z.number().finite().nonnegative();
const mult = z.number().finite().positive().max(10);
const date = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'dates are YYYY-MM-DD');

function partialRecord<K extends readonly [string, ...string[]], V extends z.ZodType>(keys: K, value: V) {
  return z.partialRecord(z.enum(keys), value);
}

// ── terrain (data/terrain.json) ──────────────────────────────────────────────

/** Move cost multiplier per mobility class; null = impassable. */
const moveCost = z.strictObject({ foot: mult.nullable(), motor: mult.nullable(), tracked: mult.nullable() });

export const TerrainDef = z.strictObject({
  id: z.enum(TERRAIN_IDS),
  nameKey: key,
  color,
  moveCost,
  /** Defender multiplier. */
  defense: mult,
  /** Attacker multiplier per unit class (absent = 1). */
  attack: partialRecord(UNIT_CLASSES, mult),
  /** Fraction of strength lost per day out of supply on this terrain. */
  supplyAttrition: z.number().min(0).max(1),
  /** Economic weight of one cell (plains = 1). */
  econWeight: nonNeg.max(10),
});
export const TerrainFile = z.strictObject({ terrain: z.array(TerrainDef) });

// ── combat (data/combat.json) ────────────────────────────────────────────────

const arm = z.array(z.enum(LAND_CLASSES)).min(1);
export const CombatFile = z.strictObject({
  /** PLAN 5.4a: a formation's fire × (1 + `superiority` × (2s − 1)), s its nation's air superiority in its zone. */
  air: z.strictObject({ comment: z.string().optional(), superiority: z.number().min(0).max(1) }),
  /** PLAN 3.4a: a side of a battle with all three arms alive in it fires × `bonus`. */
  combinedArms: z.strictObject({
    /** The unit classes of each arm. */
    arms: z.strictObject({ infantry: arm, artillery: arm, armour: arm }),
    bonus: mult,
  }),
  /** PLAN 3.4b: armour on one of `terrain` whose side has no infantry alive in the battle takes × `taken`. */
  screen: z.strictObject({ terrain: z.array(z.enum(TERRAIN_IDS)).min(1), taken: mult }),
  /** PLAN 3.4c: a unit of one of the classes `shooter` whose enemy has artillery alive in the battle fires × `fire`. */
  gunsOnGuns: z.strictObject({ shooter: arm, fire: mult }),
  /**
   * PLAN 3.4d: armour's fire at a target with no armour on one of `terrain` is × `fire`, unless the
   * target's side has a unit of `gunsOnGuns.shooter` alive in the battle.
   */
  open: z.strictObject({ terrain: z.array(z.enum(TERRAIN_IDS)).min(1), fire: mult }),
  /**
   * PLAN 3.5a: a formation loses all its org to a battle that takes the share `lossToBreak` of
   * its strength. In contact with org under `below` it breaks off for `hours`: to the ground of
   * its side nearest the point `cells` away from its nearest enemy, within `snap` cells of it,
   * or with none there to the ground of its side nearest itself within `reach` cells.
   * One that finds none tries again every `retryHours`.
   */
  retreat: z.strictObject({
    lossToBreak: z.number().positive().max(1),
    below: z.number().positive().max(1),
    hours: z.number().int().positive().max(255),
    cells: z.number().positive(),
    snap: z.number().int().nonnegative(),
    reach: z.number().int().nonnegative(),
    retryHours: z.number().int().positive(),
  }),
});

// ── unit types (data/units/*.json) ───────────────────────────────────────────

export const UnitStats = z.strictObject({
  soft: nonNeg, hard: nonNeg, defense: nonNeg, breakthrough: nonNeg, armor: nonNeg, piercing: nonNeg,
  aa: nonNeg, range_km: nonNeg, speed_kmh: z.number().finite().positive(), org: nonNeg,
  hpPerUnit: z.number().finite().positive(), detection: nonNeg, stealth: nonNeg,
  fuelPerHour: nonNeg, supplyPerHour: nonNeg,
  /** A ship's torpedoes (PLAN 4.3b): their damage an hour and their reach, km; its depth charges' damage at a submarine. 0 when left out. */
  torpedo: nonNeg.optional(), torpedo_km: nonNeg.optional(), asw: nonNeg.optional(),
  /** An aircraft's bomb load, tons (PLAN 5.5a): what a strike drops on industry. 0 when left out. */
  bomb_t: nonNeg.optional(),
});

export const UnitTypeDef = z
  .strictObject({
    id,
    nameKey: key,
    class: z.enum(UNIT_CLASSES),
    domain: z.enum(['land', 'sea', 'air']),
    /** Men / vehicles / ships / planes per element (SPEC §3.6). */
    elementSize: z.number().int().min(1).max(1000),
    mobility: z.enum(MOBILITIES),
    stats: UnitStats,
    cost: z.strictObject({ gold: nonNeg, industry: nonNeg, manpower: nonNeg, days: z.number().int().min(1) }),
    upkeep: z.strictObject({ gold: nonNeg, supply: nonNeg }),
    terrainMods: partialRecord(TERRAIN_IDS, z.strictObject({ atk: mult, def: mult, speed: mult })),
    techReq: id.optional(),
    /** A hero (PLAN 7.184): never built, queued or placed by God; one formation a nation, on the new-game option. */
    hero: z.literal(true).optional(),
    /** What the page draws it as, where that is not its class's picture (ROADMAP R524): a battalion of 1848 in shakos. */
    look: z.enum(UNIT_TYPE_LOOKS).optional(),
  })
  .superRefine((u, ctx) => {
    const domain = (LAND_CLASSES as readonly string[]).includes(u.class) ? 'land' : (SEA_CLASSES as readonly string[]).includes(u.class) ? 'sea' : 'air';
    if (u.domain !== domain) ctx.addIssue({ code: 'custom', path: ['domain'], message: `class ${u.class} is a ${domain} class` });
    const okMobility = domain === 'land' ? ['foot', 'motor', 'tracked'] : domain === 'sea' ? ['ship'] : ['air'];
    if (!okMobility.includes(u.mobility)) {
      ctx.addIssue({ code: 'custom', path: ['mobility'], message: `${domain} units move by ${okMobility.join('|')}` });
    }
  });
export const UnitsFile = z.strictObject({ comment: z.string().optional(), types: z.array(UnitTypeDef).min(1) });

// ── tech (data/tech/*.json) ──────────────────────────────────────────────────

export const TechDef = z.strictObject({
  id,
  nameKey: key,
  category: z.enum(TECH_CATEGORIES),
  /** The year from which it can be researched: a floor, nobody is ahead of it (PLAN 3.1b, ADR-128) but who has a year of its own (`early`). */
  year: z.number().int().min(1800).max(2100),
  /** Whose year is an earlier one, by nation (ROADMAP R559): Prussia had a breech-loader ten years before the others. */
  early: z.record(tag, z.number().int().min(1800).max(2100)).optional(),
  /** Whose new arms it is, the foot's, the guns' or the fleet's (ROADMAP R559); none: nobody's. */
  arm: z.enum(ARMS_OF_TECHS).optional(),
  /** It is the railways that carry an army, and the telegraph along them (ROADMAP R559). */
  rail: z.literal(true).optional(),
  /** What it costs is for so much: for 100,000 men under arms, or by the three quarters' power of the land in 100,000 km² (ROADMAP R559, `burdenOf`); none: for a state, however large. */
  per: z.enum(['men', 'land']).optional(),
  cost: z.strictObject({ gold: nonNeg, industry: nonNeg, days: z.number().int().min(1) }),
  prereqs: z.array(id),
  modifiers: partialRecord(MODIFIER_KEYS, z.number().finite().min(-1).max(5)),
}).refine((d) => Object.values(d.early ?? {}).every((y) => y < d.year), "a nation's own year is before the others'");
export const TechFile = z.strictObject({ comment: z.string().optional(), techs: z.array(TechDef).min(1) });

// ── traits (data/traits/*.json) ──────────────────────────────────────────────

export const TraitDef = z.strictObject({
  id,
  nameKey: key,
  descKey: key,
  modifiers: partialRecord(MODIFIER_KEYS, z.number().finite().min(-1).max(5)),
  /** Added to the nation's aggression (0..100) by the AI. */
  aggressionBias: z.number().int().min(-50).max(50),
  /** Traits that cannot be combined with this one (checked both ways). */
  excludes: z.array(id),
  /** The arm it is of (R522): neither offered nor drawn where a scenario has none (`without`). */
  arm: z.enum(UNIT_ARMS).optional(),
});
export const TraitsFile = z.strictObject({ traits: z.array(TraitDef).min(1) });

// ── buildings (data/buildings/*.json) ────────────────────────────────────────

export const BuildingDef = z.strictObject({
  id: z.enum(BUILDING_IDS),
  nameKey: key,
  maxLevel: z.number().int().min(1).max(20),
  /** Per level built. */
  cost: z.strictObject({ gold: nonNeg, industry: nonNeg, days: z.number().int().min(1) }),
  upkeep: z.strictObject({ gold: nonNeg }),
  coastalOnly: z.boolean(),
  /** Effect per level. */
  perLevel: partialRecord(BUILDING_EFFECT_KEYS, z.number().finite().positive()),
});
export const BuildingsFile = z.strictObject({ buildings: z.array(BuildingDef).min(1) });

// ── formation templates (data/templates/*.json) ──────────────────────────────

/** A land formation template (PLAN 1.7): elements of unit types (SPEC §3.6). */
export const TemplateDef = z.strictObject({
  id,
  nameKey: key,
  /** What a rising puts in the field and no state raises (ROADMAP R524): never queued, nor offered for building. */
  rising: z.literal(true).optional(),
  elements: z.array(z.strictObject({ type: id, count: z.number().int().min(1).max(200) })).min(1),
});
export const TemplatesFile = z.strictObject({ comment: z.string().optional(), templates: z.array(TemplateDef).min(1) });

// ── maps (data/maps/<id>/map.json) ───────────────────────────────────────────

const Projection = z.discriminatedUnion('type', [
  /** The globe from pole to pole; with its west and its east edge, a window on it (ROADMAP R531, `WINDOWS` of projection.ts). */
  z.strictObject({
    type: z.literal('miller'),
    latTopDeg: z.number().min(0).max(90),
    latBottomDeg: z.number().min(-90).max(90),
    lonWestDeg: z.number().min(-180).max(180).optional(),
    lonEastDeg: z.number().min(-180).max(180).optional(),
  }),
  /** Synthetic flat grid (toy world): square cells, no latitude scaling. */
  z.strictObject({ type: z.literal('flat') }),
]);

export const MapMeta = z
  .strictObject({
    id,
    nameKey: key,
    projection: Projection,
    /** Width of the full map at the equator, km (Earth: 40 075). */
    widthKm: z.number().positive(),
    sizes: z
      .array(z.strictObject({ id: z.string().regex(/^[A-Z]+$/), w: z.number().int().min(16), h: z.number().int().min(8) }))
      .min(1),
    defaultSize: z.string(),
    wrapX: z.boolean(),
    /** Path (relative to the site root) of the asset manifest, for maps with generated assets. */
    assets: z.string().optional(),
  })
  .superRefine((m, ctx) => {
    if (!m.sizes.some((s) => s.id === m.defaultSize)) {
      ctx.addIssue({ code: 'custom', path: ['defaultSize'], message: `'${m.defaultSize}' is not one of sizes[].id` });
    }
    const p = m.projection;
    const part = p.type === 'miller' && p.lonWestDeg !== undefined;
    m.sizes.forEach((s, i) => {
      if (!part) {
        if (s.w !== 2 * s.h) ctx.addIssue({ code: 'custom', path: ['sizes', i], message: `${s.w}×${s.h} is not 2:1 (square cells)` });
        return;
      }
      // A window: of the shape of one of `WINDOWS`, and that one's edges are the file's.
      const frame = frameOf(s.w, s.h);
      const [west, top] = unproject(0, 0, frame);
      const [east, bottom] = unproject(1, 1, frame);
      const off = Math.max(Math.abs(west - p.lonWestDeg!), Math.abs(east - (p.lonEastDeg ?? NaN)), Math.abs(top - p.latTopDeg), Math.abs(bottom - p.latBottomDeg));
      if (frame === GLOBE || !(off < 1e-6)) ctx.addIssue({ code: 'custom', path: ['sizes', i], message: `${s.w}×${s.h} is no window with these edges` });
    });
    if (part && m.wrapX) ctx.addIssue({ code: 'custom', path: ['wrapX'], message: 'a window on the globe has edges' });
  });

// ── straits (data/maps/<id>/straits.json) ────────────────────────────────────

const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

/** AoC-style walkable crossings: water cells on the segment a→b become Terrain.Crossing (PLAN 1.2); `opened`, a train ferry's first day (R523). */
export const StraitDef = z.strictObject({ id, nameKey: key, opened: date.optional(), a: lonLat, b: lonLat });
export const StraitsFile = z.strictObject({ comment: z.string().optional(), straits: z.array(StraitDef) });

// ── seas (data/maps/<id>/seas.json) ──────────────────────────────────────────

/** A seed of a sea zone (PLAN 4.1a): `part` is 0 for a sea of one zone, else 1…k. */
export const SeaSeedDef = z.strictObject({ name: z.string().min(1), part: z.number().int().min(0), lonLat });
export const SeasFile = z.strictObject({ comment: z.string().optional(), seas: z.array(SeaSeedDef) });

// ── ice (data/maps/<id>/ice.json) ────────────────────────────────────────────

/** The seas of the map's `seas.json`, by name, that ice closes to a fleet (PLAN 4.2d). */
export const IceFile = z.strictObject({ comment: z.string().optional(), closed: z.array(z.string().min(1)) });

// ── passages (data/maps/<id>/passages.json) ──────────────────────────────────

/** Water a ship passes that the cell grid closes or has as land (PLAN 4.1b): `a` and `b` are the water at each end; `opened`, a canal's first day (R523). */
export const SeaPassageDef = z.strictObject({ id, name: z.string().min(1), opened: date.optional(), a: lonLat, b: lonLat });
export const PassagesFile = z.strictObject({ comment: z.string().optional(), passages: z.array(SeaPassageDef) });

// ── ports (data/scenarios/<id>/ports.json) ───────────────────────────────────

/** Ports and naval bases (PLAN 4.1c, `src/sim/data/ports.ts`): the rule for the cities' ports, and the list by hand. */
const buildingLevel = z.number().int().min(1).max(5);
export const PortDef = z.strictObject({
  name: z.string().min(1),
  lonLat,
  water: lonLat.optional(),
  nation: z.string().regex(/^[A-Z]{3}$/).optional(),
  port: buildingLevel.optional(),
  navalBase: z.number().int().min(0).max(5),
});
export const PortsFile = z.strictObject({
  comment: z.string().optional(),
  minCitySize: z.number().int().min(1).max(5),
  reachCells: z.number().int().min(1).max(4),
  levelBySize: z.array(buildingLevel).min(1).max(5),
  ports: z.array(PortDef),
});

// ── airbases (data/scenarios/<id>/airbases.json) ─────────────────────────────

/** Airbases (PLAN 5.1c, `src/sim/data/airbases.ts`): the rule for the cities' bases, and the list by hand. */
export const AirbaseDef = z.strictObject({
  name: z.string().min(1),
  lonLat,
  nation: z.string().regex(/^[A-Z]{3}$/).optional(),
  level: buildingLevel,
});
export const AirbasesFile = z.strictObject({
  comment: z.string().optional(),
  capitalLevel: buildingLevel,
  minCitySize: z.number().int().min(1).max(5),
  sizeLevel: buildingLevel,
  bases: z.array(AirbaseDef),
});

// ── air forces (data/scenarios/<id>/air.json) ────────────────────────────────

/** The air forces of the start (PLAN 5.1d, `src/sim/data/wings.ts`): each nation's wings by template. */
export const AirFile = z.strictObject({
  comment: z.string().optional(),
  groups: z.array(z.strictObject({ nation: z.string().regex(/^[A-Z]{3}$/), template: id, count: z.number().int().min(1).max(100) })),
});

// ── scenarios (data/scenarios/<id>/scenario.json) ────────────────────────────

export const ScenarioSettings = z.strictObject({
  combatEfficiency: z.enum(COMBAT_EFFICIENCY_MODES),
  winnerTakesAll: z.boolean(),
  loopingMap: z.boolean(),
  /** Revolts take one province, or a restless region of up to 8 and of 1,000,000 km² (PLAN 1.19; PLAN 1.40 tuning; PLAN 3.9). */
  revoltMode: z.enum(['province', 'region']),
  nukesEnabled: z.boolean(),
  aiEnabled: z.boolean(),
  revival: z.strictObject({ maxPerNation: z.number().int().min(0).max(20), cooldownDays: z.number().int().min(0) }),
});

export const ScenarioMeta = z.strictObject({
  id: z.string().regex(/^[a-z0-9_]+$/),
  nameKey: key,
  descKey: key,
  /** A test world: not offered on the title screen, opened by `?scenario=<id>` only (PLAN 1.43). */
  hidden: z.boolean().optional(),
  map: id,
  /** Map size id; absent = the map's default size. */
  size: z.string().optional(),
  startDate: date,
  /** The last day of a replay of history (ROADMAP R83a): its timeline's `end`, checked equal; the title's period. */
  endDate: date.optional(),
  /**
   * A scenario built from another's files (ROADMAP R62a, ADR-919: the historical track, `1938h`, from 1938's), with
   * only what it adds in its own directory.
   */
  base: z.string().regex(/^[a-z0-9_]+$/).optional(),
  /** A seed of its own, the same every game, not offered on its form (the historical track: a replay). */
  seed: z.number().int().min(0).max(0xffffffff).optional(),
  /**
   * The part of its map the page shows (ROADMAP R522): west, north, east and south, in cells of the map's default size. The
   * window outside which nobody holds land (`ownership.json`), put on the map as the page does not project, and south of it a
   * strip as deep as the bar of a phone on its side: the window's own south edge can be moved clear of it. `at`: the place the
   * page opens on, in the same cells.
   */
  part: z.tuple([z.number().int(), z.number().int(), z.number().int(), z.number().int()]).optional(),
  at: z.tuple([z.number().int(), z.number().int()]).optional(),
  /** The map its games were on before, and the size they had: a game kept from then is on it still (ROADMAP R532), shown as it was. */
  older: z
    .strictObject({
      map: id,
      size: z.string(),
      part: z.tuple([z.number().int(), z.number().int(), z.number().int(), z.number().int()]).optional(),
      at: z.tuple([z.number().int(), z.number().int()]).optional(),
    })
    .optional(),
  /** The arms its time has not got: the page shows no panel, key or map view of them. Its units say the same (a test). */
  without: z.array(z.enum(ARMS)).min(1).optional(),
  /** Its guns fire black powder (ROADMAP R524): the page draws a white cloud at the muzzle of each shot. */
  powderSmoke: z.literal(true).optional(),
  /** Its states are called by their short names (`nation.<TAG>.short`, ROADMAP R558) everywhere but on the map and at the head of their panels. */
  shortNames: z.literal(true).optional(),
  /** The commanders of its time (`commanders.json`, ROADMAP R553) are offered with a new game, in the place of 1938's heroes. */
  commanders: z.literal(true).optional(),
  settings: ScenarioSettings,
});

// ── scenario nations + ownership (data/scenarios/<id>/{nations,ownership}.json) ─

/** By nation a figure by the year, in order; between two of them on the straight line. */
const byYears = z.record(tag, z.array(z.tuple([z.number().int(), z.number().positive().max(3)])).min(1).refine((l) => l.every((p, i) => i === 0 || p[0] > l[i - 1]![0]), 'its years in order'));

/** Provinces by whole countries (admin-0 codes) and one by one (admin-1 codes, a scenario's own among them). */
const listedProvinces = z.strictObject({ countries: z.array(z.string().regex(/^[A-Z0-9]{3}$/)).optional(), provinces: z.array(z.string()).optional() });

/** Scenario nation (PLAN 1.3/1.4, SPEC §3.4). Nation id = index + 1. */
export const NationDef = z.strictObject({
  tag,
  nameKey: key,
  adjectiveKey: key,
  color,
  government: z.enum(GOVERNMENTS),
  traits: z.array(id).max(4),
  /** 0 = never starts wars … 100 = attacks at any chance (AI, SPEC §7). */
  aggression: z.number().int().min(0).max(100),
  /** AoC-style income bonus, percent. */
  incomeBonus: z.number().int().min(-100).max(100),
  fightToDeath: z.boolean(),
  /** Seat of government; PLAN 1.5 binds it to the nearest city. */
  capital: z.strictObject({ name: z.string().min(1), lonLat }),
  /** Puppet relation (SPEC §3.5). */
  overlord: z.strictObject({ tag, autonomy: z.number().int().min(0).max(100) }).optional(),
  /** Cores beyond the territory the nation owns at start (admin-0 / admin-1 codes): claims, beside the core of each province. */
  extraCores: listedProvinces.optional(),
  /** The provinces that are this people's own under another's rule (ADR-1409): their core is it, not the nation that holds them. */
  cores: listedProvinces.optional(),
  /** false = a dead nation that exists only through its cores (revivable, PLAN 1.20). */
  alive: z.boolean().optional(),
  /** Techs it knows at the start beyond those every nation knows and those of its order of battle (PLAN 3.1a). */
  techs: z.array(id).min(1).optional(),
});
export const NationsFile = z.strictObject({ nations: z.array(NationDef).min(1).max(65535) });

const ring = z.array(lonLat).min(3);

/** Years of which the seed draws a month: from the first to the last, or of one year alone. */
const yearSpan = z.tuple([z.number().int(), z.number().int()]).refine(([a, b]) => a <= b, 'the first year not after the last');

/** Starting diplomacy (PLAN 1.4, SPEC §3.5): one alliance per nation, guarantees, wars in progress. */
export const DiplomacyFile = z.strictObject({
  comment: z.string().optional(),
  alliances: z.array(
    z.strictObject({ id, nameKey: key, leader: tag, members: z.array(tag).min(2), unity: z.number().int().min(0).max(100) }),
  ),
  /** `from`, `until` (ROADMAP R555): the years of which the seed draws the one in which it is given, or runs out; `ever`: one that is to come is given in that share of the games alone. */
  guarantees: z.array(
    z.strictObject({ guarantor: tag, target: tag, note: z.string().optional(), from: yearSpan.optional(), until: yearSpan.optional(), ever: z.number().gt(0).lt(1).optional() }).refine((g) => g.ever === undefined || g.from !== undefined, 'ever: of a guarantee that is to come alone').refine((g) => !g.from || !g.until || g.from[1] < g.until[0], 'it is given before it runs out'),
  ),
  /** The wars of its first day. `rising`: the people whose rising it is, alone on its side against its ruler (`War.rising`, ROADMAP R535). */
  wars: z.array(z.strictObject({ id, nameKey: key, attackers: z.array(tag).min(1), defenders: z.array(tag).min(1), startDate: date, rising: tag.optional() })),
});

// ── flags (data/flags/presets.json, data/scenarios/<id>/flags.json) ──────────

const flagColor = z.string().regex(/^(#[0-9a-f]{6}|\$[1-9])$/, "flag colours are #rrggbb or a preset parameter '$1'..'$9'");
const frac = z.number().min(-0.5).max(1.5);
const pos = z.number().positive().max(2);
/** Recursive (cantons nest layers); typed loosely here, `FlagLayer` in shared/flags.ts is the code type. */
export const FlagLayer: z.ZodType = z.lazy(() =>
  z.discriminatedUnion('t', [
    z.strictObject({ t: z.literal('stripes'), dir: z.enum(['h', 'v']), colors: z.array(flagColor).min(1).max(20), weights: z.array(z.number().positive().max(100)).optional() }),
    z.strictObject({ t: z.literal('rect'), x: frac, y: frac, w: pos, h: pos, color: flagColor }),
    z.strictObject({ t: z.literal('cross'), color: flagColor, width: pos, cx: frac.optional(), cy: frac.optional(), length: pos.optional() }),
    z.strictObject({ t: z.literal('saltire'), color: flagColor, width: pos }),
    z.strictObject({ t: z.literal('triangle'), color: flagColor, depth: pos }),
    z.strictObject({ t: z.literal('disc'), cx: frac, cy: frac, r: pos, color: flagColor }),
    z.strictObject({
      t: z.literal('star'), cx: frac, cy: frac, r: pos, color: flagColor,
      points: z.number().int().min(3).max(24).optional(), inner: z.number().positive().max(1).optional(), rotation: z.number().optional(),
    }),
    z.strictObject({ t: z.literal('crescent'), cx: frac, cy: frac, r: pos, color: flagColor, cut: flagColor, offset: z.number().min(-1).max(1), cutR: pos.optional() }),
    z.strictObject({ t: z.literal('poly'), points: z.array(z.tuple([frac, frac])).min(3), color: flagColor }),
    z.strictObject({ t: z.literal('canton'), x: frac, y: frac, w: pos, h: pos, layers: z.array(FlagLayer).min(1) }),
    z.strictObject({ t: z.literal('preset'), name: id, colors: z.array(flagColor).optional() }),
  ]),
);
export const FlagSpecSchema = z.strictObject({ aspect: z.number().min(0.5).max(3), layers: z.array(FlagLayer).min(1) });
export const FlagPresetsFile = z.strictObject({ comment: z.string().optional(), presets: z.record(id, z.array(FlagLayer).min(1)) });
export const FlagsFile = z.strictObject({ comment: z.string().optional(), flags: z.record(tag, FlagSpecSchema) });

/** Economy calibration (PLAN 1.9): GDP (bn 1990 $) and GDP per head per economic unit, an NE admin-0 country or one of `units`. */
const adm0 = z.string().regex(/^[A-Z0-9]{3}$/);
export const EconomyFile = z.strictObject({
  comment: z.string().optional(),
  defaultPerCapita: z.number().positive(),
  usPerCapita: z.number().positive(),
  /** What a unit's output is worth in the game's money beside 1938's (ADR-1409); 1 when not given. */
  level: z.number().positive().max(100).optional(),
  gdp: z.record(adm0, z.number().positive().max(5000)),
  perCapita: z.record(adm0, z.number().positive().max(20000)),
  /** Units of its own in place of the countries: each the provinces (admin-1 codes) it is made of. */
  units: z.record(adm0, z.array(z.string()).min(1)).optional(),
});

/** Starting land order of battle (PLAN 1.7). */
export const OobFile = z.strictObject({
  comment: z.string().optional(),
  /** The day its garrisons are their nation's to move (ROADMAP R521, ADR-1411). */
  garrisonsUntil: date.optional(),
  groups: z.array(
    z.strictObject({
      nation: tag,
      template: id,
      count: z.number().int().min(1).max(100),
      at: lonLat,
      note: z.string().optional(),
      /** It keeps to its place until `garrisonsUntil`, or until a day of its own (`PlayerOrderKind.kept`). */
      garrison: z.union([z.literal(true), date]).optional(),
    }),
  ),
});

/** Starting fleets (PLAN 4.2b, `src/sim/data/fleets.ts`): each group at a naval base of ports.json, by its name. */
export const FleetsFile = z.strictObject({
  comment: z.string().optional(),
  groups: z.array(
    z.strictObject({ nation: tag, template: id, count: z.number().int().min(1).max(100), port: z.string().min(1), note: z.string().optional() }),
  ),
});

/**
 * The heroes of a start (PLAN 7.184, `addHeroes1938`), on the option `heroes`: each a hero
 * template of a living nation, of the land or the sea; a sea hero at a naval base of ports.json
 * that its nation holds, by its name; a land hero at its nation's capital.
 */
export const HeroesFile = z.strictObject({
  comment: z.string().optional(),
  heroes: z.array(z.strictObject({ nation: tag, template: id, domain: z.enum(['land', 'sea']), port: z.string().min(1).optional() })),
});

/** City-list inputs (PLAN 1.5): keys are 'NE NAME|ADM0_A3'; read by tools/data/cities.ts. */
const placeKey = z.string().regex(/^[^|]+\|[A-Z0-9]{3}$/, "place keys are 'NAME|ADM0'");
export const CityRulesFile = z.strictObject({
  comment: z.string().optional(),
  maxScalerank: z.number().int().min(0).max(10),
  minSpacingCells: z.number().positive().max(20),
  include: z.array(placeKey),
  renames: z.record(placeKey, z.string().min(1)),
  exclude: z.array(placeKey),
});

/** Generated city list (PLAN 1.5): one capital city per living nation. */
export const CitiesFile = z.strictObject({
  comment: z.string().optional(),
  cities: z.array(z.strictObject({ name: z.string().min(1), lonLat, size: z.number().int().min(1).max(5), capitalOf: tag.optional(), of: tag.optional() })).min(1),
});

/** Ownership rules (PLAN 1.3): country → tag, province overrides, polygon regions, occupation. */
export const OwnershipFile = z.strictObject({
  comment: z.string().optional(),
  /** West, south, east, north, in degrees: a province whose place is outside, and that `byProvince` does not name, is nobody's (ADR-1409). */
  window: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
  /** adm0_a3 → owner tag (null = unowned). Every adm0 in the admin-1 data must be listed. */
  byCountry: z.record(z.string().regex(/^[A-Z0-9]{3}$/), tag.nullable()),
  /** adm1_code → owner tag. */
  byProvince: z.record(z.string(), tag),
  /** Applied in order to land cells currently owned by one of `onlyFrom`. */
  regions: z.array(z.strictObject({ id, owner: tag, onlyFrom: z.array(tag).min(1), note: z.string().optional(), ring })),
  /** Sets the controller of `owner`'s cells inside the ring (occupation). */
  occupation: z.array(z.strictObject({ id, controller: tag, owner: tag, note: z.string().optional(), ring })),
});

/** A scenario's own provinces (ADR-1409, `src/sim/data/redraw.ts`), drawn out of the map's, and what the map's were called. */
export const ProvincesFile = z.strictObject({
  comment: z.string().optional(),
  provinces: z.array(z.strictObject({ id: z.string().min(1), name: z.string().min(1).optional(), at: lonLat.optional(), parts: z.array(z.strictObject({ from: z.array(z.string()).min(1), ring: ring.optional() })).min(1) })),
  names: z.record(z.string(), z.string().min(1)),
});

export type TerrainDef = z.infer<typeof TerrainDef>;
export type UnitTypeDef = z.infer<typeof UnitTypeDef>;
export type TechDef = z.infer<typeof TechDef>;
export type TraitDef = z.infer<typeof TraitDef>;
export type BuildingDef = z.infer<typeof BuildingDef>;
export type MapMeta = z.infer<typeof MapMeta>;
export type ScenarioMeta = z.infer<typeof ScenarioMeta>;
export type NationDef = z.infer<typeof NationDef>;
export type OwnershipFile = z.infer<typeof OwnershipFile>;
export type DiplomacyFile = z.infer<typeof DiplomacyFile>;
export type EconomyFile = z.infer<typeof EconomyFile>;
export type ProvincesFile = z.infer<typeof ProvincesFile>;
export type CitiesFile = z.infer<typeof CitiesFile>;
export type FlagsFile = { flags: Record<string, FlagSpec> };

// ── file table + validation ──────────────────────────────────────────────────

// ── the historical track's timeline (data/scenarios/<id>/timeline.json, ROADMAP R62b, ADR-919) ──

/** An event's when: its day, and the hour of that day (0 when not given); a note of what it is, for readers. */
/**
 * A stage's own window of fighting (ROADMAP R77, the user's question of 2026-11-13: "why does the hold need to be 7
 * days in all cases?"): the days before it its area's hold is lifted (`Track.openStages`); FIGHT_DAYS when absent.
 */
const fightDays = z.number().int().min(1).max(120).optional();
const when = { date, hour: z.number().int().min(0).max(23).optional(), note: z.string().optional() };
const tags = z.array(tag).min(1);
/**
 * Land named by the map's codes (R69b, ADR-985): whole countries (admin-1 `adm0`) and provinces (`adm1`), beside or in
 * place of a ring; a cell is in when its province is.
 */
const byCode = { countries: z.array(z.string().regex(/^[A-Z0-9]{3}$/)).min(1).optional(), provinces: z.array(z.string().min(1)).min(1).optional() };

/**
 * One event of the timeline (SPEC §7.7), its parties by tag. The kinds of R62b; territory, births, strikes and
 * objectives come with R62c-e.
 */
export const TimelineEvent = z.discriminatedUnion('kind', [
  /**
   * A war of these sides alone (each leader first, its puppets with it but those `without`, which stay neutral, R62f):
   * the sim's calls of allies do not apply. `beside` [a, b] (R247, ADR-1179): `a`'s side fights it beside `b`, on `b`'s side
   * of the war `b` has with the other side's leader; no nation more is at war.
   */
  z.strictObject({ ...when, kind: z.literal('war'), attackers: tags, defenders: tags, without: tags.optional(), beside: z.tuple([tag, tag]).optional() }),
  /** `nation` (with its puppets but those `without`) joins the war between `beside` and `against`, on `beside`'s side. */
  z.strictObject({ ...when, kind: z.literal('join'), nation: tag, beside: tag, against: tag, without: tags.optional() }),
  /** The war between `a` and `b` ends: white (each keeps its own) or on its score, as the sim's peace (its terms). */
  z.strictObject({ ...when, kind: z.literal('peace'), a: tag, b: tag, terms: z.enum(['white', 'score']) }),
  /**
   * `target` annexed by `annexer`. `tell: 'note'` (R64d): its row is told by the note alone, where "{a} was annexed by
   * {b}" would mislead (the Reich's remnant after the zones: not the Soviet Union taking Germany).
   */
  z.strictObject({ ...when, kind: z.literal('annex'), annexer: tag, target: tag, patches: z.number().int().positive().optional(), tell: z.literal('note').optional() }),
  z.strictObject({ ...when, kind: z.literal('puppet'), overlord: tag, subject: tag, autonomy: z.number().int().min(0).max(100) }),
  z.strictObject({ ...when, kind: z.literal('release'), subject: tag }),
  /** `nation` joins `leader`'s alliance; one is made, named `nameKey`, when the leader has none. */
  z.strictObject({ ...when, kind: z.literal('allianceJoin'), nation: tag, leader: tag, nameKey: key }),
  z.strictObject({ ...when, kind: z.literal('allianceLeave'), nation: tag }),
  /**
   * The alliance `leader` leads is dissolved, every member out (R80b, ADR-1045: the Warsaw Pact, 1 July 1991). From then
   * on a bloc led by `leader` is none: the blocs are one, the strongest other (`blocsOf`), and a pact `leader` leads
   * later stands outside deterrence and aid (ADR-1031's answer 3).
   */
  z.strictObject({ ...when, kind: z.literal('allianceEnd'), leader: tag }),
  /** A guarantee given, or with `end` (R62i2) withdrawn. */
  z.strictObject({ ...when, kind: z.literal('guarantee'), guarantor: tag, target: tag, end: z.boolean().optional(), note: z.string().optional() }),
  /**
   * The land inside `ring` that one of `from` owns becomes `to`'s, owned and held (a treaty's cession, R62c). The ring
   * as `ownership.json`'s regions: lon/lat, a cell taken when its centre is inside. Or the land of `countries` and
   * `provinces` (R69b): a handover, with no window of fighting.
   */
  z.strictObject({ ...when, kind: z.literal('transfer'), to: tag, from: tags, ring: ring.optional(), ...byCode, fightDays, note: z.string().optional() }),
  /**
   * The land inside `ring` that one of `of` owns is held by `by`, its owner unchanged (an occupation, R62c); `by` among
   * `of` takes its own back (R62g2). The land formations there of those who held it, held off from `by` (a hold), are
   * set down on their own nearest land behind the new line (R66c).
   */
  z.strictObject({ ...when, kind: z.literal('occupy'), by: tag, of: tags, ring, fightDays, note: z.string().optional() }),
  /**
   * A nation of the scenario dormant until now is born (R62d) on the land in `ring` that one of `from` owns: owned
   * and held, its cores, its capital the city of its own nearest its table's capital. Its land by `countries` and
   * `provinces` (R69b) beside or in place of the ring. With `forces` (R80c, ADR-1046: a great power's breakup) the
   * givers' forces there are its too: a land formation on its land, a fleet whose nearest port is its, an air wing at
   * an airbase on its land or on such a fleet; the givers' warheads stay theirs (ADR-1031's answer 2).
   */
  z.strictObject({ ...when, kind: z.literal('born'), nation: tag, from: tags, ring: ring.optional(), ...byCode, forces: z.boolean().optional(), note: z.string().optional() }),
  /**
   * A war's objective (R62e): until `until`, `nation`'s operational AI weights the front sectors within `km` of `at`,
   * and its invasion AI the cities there it may land by, OBJECTIVE_WEIGHT times.
   */
  z.strictObject({ ...when, kind: z.literal('objective'), nation: tag, at: lonLat, km: z.number().positive().max(3000), until: date, note: z.string().optional() }),
  /**
   * A phase's buff (R62f, SPEC §7.7 "phase buffs"): `nation`'s attack, defence, manpower, income or speed + `magnitude`
   * until `until`, granted as God Mode's are (`grantBuff`, named "History's course").
   */
  z.strictObject({ ...when, kind: z.literal('buff'), nation: tag, buff: z.enum(['attack', 'defense', 'manpower', 'income', 'speed']), magnitude: z.number().min(-0.9).max(3), until: date }),
  /**
   * Forces arriving (R62f, SPEC §7.7 "historical arrivals of forces"): `count` formations of land template `template`
   * set down for `nation` at `at` (its land point), as God Mode's spawn places one.
   */
  z.strictObject({ ...when, kind: z.literal('forces'), nation: tag, template: id, count: z.number().int().min(1).max(60), at: lonLat, kept: date.optional() }),
  /**
   * A front held (R62f2): until `until` the nations of `sides[0]` and of `sides[1]`, and their puppets, stay at war but
   * do not fight on land: no land combat between them, no land taken by either from the other, no plan of attack on
   * the other. Ships and aircraft fight on; with `air` (R74h: the Sino-Soviet border war of 1969, a clash on the
   * Ussuri) no aircraft of either side flies at the other's either.
   */
  z.strictObject({ ...when, kind: z.literal('hold'), sides: z.tuple([tags, tags]), until: date, air: z.boolean().optional() }),
  /**
   * Each of `nations` (with its puppets of its side) leaves every war `against` fights on the other side (R62g1: an
   * armistice); the land each side held of the other goes back, as at a white peace.
   */
  z.strictObject({ ...when, kind: z.literal('leave'), nations: tags, against: tag }),
  /**
   * A front moved by rail (R62g1): of `nation`'s land formations in `from`, the `share` first by id march to the places
   * of `to` in turn, as a player's orders (the AI leaves each alone until it is there).
   */
  /**
   * An evacuation (R62g2): `nation`'s land formations in `ring` leave the theatre, their men back to its pool; held off
   * from a foe beside the ring (a hold, R66c), set down on its nearest land outside it where it has any within reach
   * over land. Or a pocket (`captured`, R62g3): they are taken, their men lost. With `fleets` (a surrender, R62i0) its ships and air
   * wings go too, wherever they are. Its formations at sea for that land turn back (R246c).
   */
  z.strictObject({ ...when, kind: z.literal('withdraw'), nation: tag, ring, captured: z.boolean().optional(), fleets: z.boolean().optional(), note: z.string().optional() }),
  z.strictObject({ ...when, kind: z.literal('redeploy'), nation: tag, from: ring, to: z.array(lonLat).min(1), share: z.number().gt(0).max(1) }),
  /**
   * A nuclear strike of the timeline's (R62h3: Hiroshima, Nagasaki): a fission warhead of `nation`'s bursts at `at`,
   * its effects a launch's, with no stockpile, bomber or toggle asked. The AI strikes nothing while the track steers.
   */
  z.strictObject({ ...when, kind: z.literal('nuke'), nation: tag, at: lonLat, note: z.string().optional() }),
  /**
   * A nation's atomic bomb (R69f, ADR-989): its test. It knows the bomb from now and may build warheads; while the
   * track steers, no nation it has not named may go for the bomb; after it, the usual rules.
   */
  z.strictObject({ ...when, kind: z.literal('bomb'), nation: tag }),
  /**
   * A regime change (R71a, ADR-992): a coup or a revolution. The nation's aggression (and its static command
   * efficiency, as at the start) becomes `aggression`; told by its note. A nation's government drives no rule, so it is
   * not set; its alignment is the `allianceJoin`, `allianceLeave` or `guarantee` of the same day.
   */
  // `traits` (R74d): the regime's traits in place of the nation's (post-war Japan and Italy are not militarist).
  z.strictObject({ ...when, kind: z.literal('regime'), nation: tag, aggression: z.number().int().min(0).max(100), traits: z.array(id).max(4).optional(), note: z.string() }),
  /**
   * A new name and flag (R62i4): from now on the nation bears the identity `as` (`nation.<as>` and its flag), as Siam
   * Thailand, British India India, Communist China the People's Republic.
   */
  z.strictObject({ ...when, kind: z.literal('rename'), nation: tag, as: z.string().regex(/^[A-Z]{3}$/), note: z.string().optional() }),
  /** A seat moved (R62i2: Beijing, Taipei): the nation's own city nearest `at` becomes its capital. */
  // `city` (R74c): the seat's name, a city founded there when the nation has none of its own within CAPITAL_CITY_KM.
  z.strictObject({ ...when, kind: z.literal('capital'), nation: tag, at: lonLat, city: z.string().optional(), note: z.string().optional() }),
  /**
   * A city renamed (R86e; critic run 71, R71-N5: "Keijō, South Korea" in 1975): the city nearest `at`, within
   * CAPITAL_CITY_KM, bears `as` from then, in the replay and in a game played free after it.
   */
  z.strictObject({ ...when, kind: z.literal('cityName'), at: lonLat, as: z.string().min(1) }),
]);
export type TimelineEvent = z.infer<typeof TimelineEvent>;
export const TimelineFile = z.strictObject({
  comment: z.string().optional(),
  /** The day the track ends, after that day's first hour's events (R62d; absent: it runs until an intervention). */
  end: date.optional(),
  events: z.array(TimelineEvent).superRefine((events, ctx) => {
    // A transfer or a birth names its land (R69b): a ring, countries or provinces.
    events.forEach((e, i) => {
      if ((e.kind === 'transfer' || e.kind === 'born') && !e.ring && !e.countries && !e.provinces) ctx.addIssue({ code: 'custom', path: [i], message: `a ${e.kind} names its land: a ring, countries or provinces` });
    });
  }),
  /**
   * The land as history had it on dates (R62f), each the one before it with its own changes, over the start's owners:
   * whole countries and provinces by admin code, then rings where a border cuts one (`onlyFrom` as `ownership.json`'s).
   * Drawn on their own, not from the events' rings: `tools/diag/historyMatch` measures the track against them.
   */
  maps: z
    .array(
      z.strictObject({
        date,
        note: z.string().optional(),
        byCountry: z.record(z.string().regex(/^[A-Z0-9]{3}$/), tag).optional(),
        byProvince: z.record(z.string(), tag).optional(),
        regions: z.array(z.strictObject({ owner: tag, onlyFrom: tags, ring })).optional(),
        /**
         * Who held what on the date, where it was not its owner (R62g0): the land of `of` in these countries,
         * provinces and rings held by `by`. Each map's own, not laid over the map before it.
         */
        occupied: z
          .array(
            z.strictObject({
              by: tag,
              of: tags,
              countries: z.array(z.string().regex(/^[A-Z0-9]{3}$/)).optional(),
              provinces: z.array(z.string()).optional(),
              rings: z.array(ring).optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});
export type TimelineFile = z.infer<typeof TimelineFile>;

/** Who comes beside a rising, or `against` it, within `days` of it, and goes home within `until` (ROADMAP R521). */
const RisingHelp = z.strictObject({
  nation: tag,
  against: z.literal(true).optional(),
  days: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
  chance: z.number().min(0).max(1),
  until: z.tuple([z.number().int().min(1), z.number().int().min(1)]).optional(),
  /** The identity it takes as it comes. */
  as: tag.optional(),
  /** Its coming has a headline of its own (`rising.<id>.<nation>`). */
  tell: z.literal(true).optional(),
});
export type RisingHelp = z.infer<typeof RisingHelp>;
const rising = {
  id,
  nation: tag,
  /** The province of the town it breaks out in: it comes only while those it rises against (a people's ruler, else the nation's own) hold it. */
  seat: z.string().min(1),
  /** The first day it may come, and how many days more it still may. */
  date,
  days: z.number().int().min(0),
  chance: z.number().min(0).max(1),
  /** The risings it answers (above it in the file): with none of them come, `without` times its chance. */
  after: z.array(id).min(1).optional(),
  without: z.number().min(0).max(1).optional(),
  /** What it puts in the field: formations by template. */
  raises: z.record(id, z.number().int().min(1)).optional(),
  help: z.array(RisingHelp).min(1).optional(),
  /**
   * Its friends of the first hour, each by its own chance (ROADMAP R536): one at war with its foe already fights that war beside it, another comes into this one; `sends`: with a
   * corps, that share of its army (`War.corps`).
   */
  beside: z.array(z.strictObject({ nation: tag, chance: z.number().min(0).max(1), sends: z.number().min(0).max(1).optional() })).min(1).optional(),
  /** It comes only while one of `beside` fights its foe, in a war that is none of years (`warfare.json`'s `war`). */
  joins: z.literal(true).optional(),
};
/**
 * A commander of a scenario's time (ROADMAP R553, `src/sim/commanders.ts`): the state whose army he led, where he was (at the start, or as he comes), and what the fire of a camp he leads is worth.
 * `from`: the day he had an army or a corps of one; none, before the start. `until`: the day he died of no enemy's hand (`dies`) or was in no service any more. `source`: where it is from.
 */
export const CommanderDef = z.strictObject({
  id,
  nation: tag,
  worth: z.number().gt(1).max(1.5),
  at: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  from: date.optional(),
  until: date.optional(),
  dies: z.literal(true).optional(),
  source: z.string().min(1),
});
export type CommanderDef = z.infer<typeof CommanderDef>;
export const CommandersFile = z.strictObject({ comment: z.string().optional(), commanders: z.array(CommanderDef).min(1) });
export type CommandersFile = z.infer<typeof CommandersFile>;
/** A rising of a scenario's start (ROADMAP R521, ADR-1411): what it does is `src/sim/risings.ts`'s. */
export const RisingDef = z.discriminatedUnion('kind', [
  /** A people without a state, on its land against the state `from` that holds it; `over`: the garrison's share that goes over. */
  z.strictObject({ ...rising, kind: z.literal('people'), from: tag, provinces: z.array(z.string().min(1)).min(1).optional(), over: z.number().min(0).max(1) }),
  /** A government falls, and those of `also`: `months` of disorder; `as`, the identity its state takes. */
  z.strictObject({
    ...rising,
    kind: z.literal('government'),
    also: z.array(tag).min(1).optional(),
    months: z.number().int().min(1),
    as: tag.optional(),
    /** Put back by those who came against it, it is the vassal, of this autonomy, of the one in its capital. */
    garrison: z.number().int().min(0).max(100).optional(),
    /** Its own end: the state takes its old name and flag again. */
    ends: z.strictObject({ date, days: z.number().int().min(0), chance: z.number().min(0).max(1) }).optional(),
  }),
  /** A vassal breaks from its overlord. */
  z.strictObject({ ...rising, kind: z.literal('vassal') }),
  /**
   * A power goes to war with `on` (ROADMAP R536); `people`: its whole people takes up arms, as in a rising, and beaten it is `on`'s vassal; `stands`: for so many days nobody in
   * it asks for peace but who is crushed (from June 1812 to the armistice of April 1814 nobody did), nor does its foe let a people in arms go, or bind it while it holds out.
   */
  z.strictObject({ ...rising, kind: z.literal('war'), on: tag, people: z.literal(true).optional(), stands: z.number().int().min(1).max(2500).optional() }),
]);
export type RisingDef = z.infer<typeof RisingDef>;
export const RisingsFile = z.strictObject({ comment: z.string().optional(), risings: z.array(RisingDef) });
export type RisingsFile = z.infer<typeof RisingsFile>;
/** What the regular foot of a nation wears where that is not what the types of its units have (ROADMAP R557): from the first day of a year, until a later row of its own. A row without a nation is for all who have none; with `militia` its militia wear it too. */
export const HatsFile = z.strictObject({
  comment: z.string().optional(),
  hats: z.array(z.strictObject({ nation: tag.optional(), hat: z.enum(HATS), militia: z.literal(true).optional(), from: z.number().int().min(1700).max(1900), note: z.string().min(1) })).superRefine((rows, ctx) => {
    const last = new Map<string | undefined, number>();
    rows.forEach((r, i) => {
      if (r.from <= (last.get(r.nation) ?? -Infinity)) ctx.addIssue({ code: 'custom', path: [i], message: 'the rows of a nation are in the order of their years' });
      last.set(r.nation, r.from);
    });
  }),
});
export type HatsFile = z.infer<typeof HatsFile>;
/**
 * How wars of a scenario's time went, where not as 1938's (ROADMAP Batch 91, SPEC §7.8): what its rules do is `src/sim/warfare.ts`'s and
 * `src/sim/systems/settlement.ts`'s.
 */
export const WarfareFile = z.strictObject({
  comment: z.string().optional(),
  peace: z
    .strictObject({
      /** The most of its land a beaten state gives up by the peaces of `years` years together: a share, and km²; and the share where the land is the taker's to want (`aims`). */
      share: z.number().min(0).max(1),
      km2: z.number().int().min(0),
      claimed: z.number().min(0).max(1),
      years: z.number().int().min(1),
      /** The days of truce with a state that was not its side's leader and gave nothing up (none: as long as the leader's): Russia, who had signed nothing at Pressburg, fought Napoleon again within the year (ROADMAP R535). */
      armistice: z.number().int().min(0).optional(),
      /** The years after a peace, the first and the last, of which the seed draws the one from which a state goes to war for the land it gave up there. */
      back: z.tuple([z.number().int().min(0), z.number().int()]).refine(([a, b]) => a <= b, 'the first year before the last'),
      /** The most km² of a state that a peace may bind, or end. */
      small: z.number().int().min(0),
      /** The days before which nobody asks for peace. */
      least: z.number().int().min(0),
      /** Those running on which nobody in a war fights, besieges or takes land after which it ends on that day's terms (ROADMAP R544; `quietDays`). */
      still: z.number().int().min(1),
      /** Whether a state whose capital was taken in the war gives up what a winner wants of it where nobody of the winners stands as well, and a small vassal of the beaten that is wanted goes whole (ROADMAP R555); none: only what they hold. */
      unheld: z.boolean().optional(),
      /** The score behind, and the exhaustion, at which a side asks for peace. */
      sues: z.number().int().min(10).max(100),
      worn: z.number().int().min(10).max(100),
      /** The exhaustion a side has at the least when it asks, beaten; at which it takes the peace of a winner that holds all it wants, and grants one short of that. */
      yields: z.number().int().min(0).max(100),
      /** What the beaten pays: the share of its income, and the years of it at the least and at the greatest lead. */
      indemnity: z.strictObject({ income: z.number().min(0).max(1), years: z.tuple([z.number().min(0), z.number().min(0)]) }),
    })
    .refine((p) => p.share <= p.claimed && p.indemnity.years[0] <= p.indemnity.years[1], 'share is at most claimed, and the years of an indemnity in order'),
  /** How long its wars go on (ROADMAP R535, `src/sim/systems/war.ts`); none: as in every other world. */
  war: z
    .strictObject({
      /** The weariness a day of a war brings each side (0.1 in every other): Britain and France fought eleven years. */
      tires: z.number().min(0).max(1),
      /** The days after which a war ends on its score (`MAX_WAR_DAYS`), and those running without a land front between its sides after which it does (`FRONTLESS_DAYS`). */
      days: z.number().int().min(1),
      frontless: z.number().int().min(1),
      /** The states that a war tires less than another, by the share of the weariness that a side they lead has of it: Britain, whom no army reached. */
      holds: z.record(tag, z.number().min(0).max(1)),
    })
    .optional(),
  /** The AI's landings (ROADMAP R535, `src/sim/ai/invasion.ts`); none: as in every other world. With them no transports leave a port that the enemy blockades. */
  landings: z
    .strictObject({
      /** The most of its army a nation ships across the sea, a share. */
      abroad: z.number().min(0).max(1),
      /** How far about a place the enemy's men are looked for (cells of the default size), and the men that its transports take for each of those at which it lands there. */
      near: z.number().positive(),
      odds: z.number().positive(),
      /** The share of the enemy's power at sea that its side has at the least, or it ships nobody. */
      fleet: z.number().min(0),
      /** The men for each of the enemy's on a land, those in his fortresses too, with which it has enough there: its ferry brings no more. */
      enough: z.number().positive(),
    })
    .optional(),
  /** Its battles and its beaten armies (ROADMAP R527, `src/sim/systems/fieldBattles.ts`). */
  battles: z.strictObject({
    /** The men in contact from which a fight is a battle, in all and on either side. */
    men: z.number().int().min(1),
    each: z.number().int().min(1),
    /** The org from which a formation's men are counted for that. */
    stands: z.number().min(0).max(1),
    /** Its fire beside a skirmish's, and the share that a camp's fortune of the day makes it more or less. */
    fire: z.number().positive(),
    luck: z.number().min(0).max(0.9),
    /** The share of its men a formation has lost in a fight when it has no order left. */
    lossToBreak: z.number().positive().max(1),
    /** The might for each of the enemy's at which an army attacks (`src/sim/ai/fieldArmies.ts`); the side that began the war does at even odds. */
    attack: z.number().positive(),
    /** The share of a camp's men that are of formations that broke when the camp is beaten. */
    breaks: z.number().positive().max(1),
    /** How far the beaten go back together (cells of the default size), for how many hours nobody fights them on the way (a byte), the share of their men they leave behind, and the order they have left at the most. */
    back: z.number().positive(),
    hours: z.number().int().min(1).max(255),
    taken: z.number().min(0).max(1),
    order: z.number().min(0).max(1),
    /** The hours out of contact in which a formation gets all its order back, and the order under which the AI sends it to no front. */
    regain: z.number().int().min(1),
    fit: z.number().min(0).max(1),
    /** What a battle its whole army lost weighs in a side's score and in its weariness. */
    score: z.number().min(0).max(100),
    weary: z.number().min(0).max(100),
    /** What a man of a nation's army is worth in a battle beside another's, by the year, in order, and on the straight line between two (ROADMAP R535); none: as much. */
    worth: byYears.optional(),
  }),
  /**
   * The war of a people that rose (ROADMAP R527): the share of its army the ruler keeps at home (`src/sim/ai/fieldArmies.ts`), and the share of its men that each
   * formation of the risen has again on the first of a month from those who answer the call (`src/sim/risings.ts`).
   */
  risen: z.strictObject({ home: z.number().min(0).max(1), levy: z.number().min(0).max(1) }),
  /** Its vassals, where not as 1938's puppets (ROADMAP R530, `src/sim/systems/puppets.ts`, `src/sim/systems/settlement.ts`). */
  vassals: z.strictObject({
    /** The autonomy of a state bound at a peace, or put back under the overlord it rose against (30 in every other world). From 50 on an overlord never makes one a part of itself. */
    bound: z.number().min(0).max(100),
    /** By how much a vassal's autonomy grows a month of itself (`AUTONOMY_DRIFT` in every other world); over 90 it is free. */
    drift: z.number().min(0).max(5),
    /** By how much it grows when its overlord has lost a war at a lead of 100, and at a smaller one the less. */
    loosened: z.number().min(0).max(100),
    /** Whether they are free, every one, when their overlord gives something up at a peace whose winners took its capital (ROADMAP R536: Napoleon's, with Paris). */
    fall: z.boolean().optional(),
  }),
  /**
   * The share of its men that an enemy's army loses a day on the land of these beside its battles, fed or not (ROADMAP R536, `src/sim/systems/supply.ts`): to hunger, sickness and
   * bands. Absent: nobody's.
   */
  toll: z.record(tag, z.number().min(0).max(0.05)).optional(),
  /**
   * The share of its men that each land formation of a nation at war is refilled by a month for no gold where it stands in its own country, by men called up from the pool, before what the treasury pays for (ROADMAP
   * R536, `src/sim/ai/economic.ts`). Absent: none.
   */
  muster: z.number().min(0).max(1).optional(),
  /**
   * The footing of peace (ROADMAP R589, `src/sim/footing.ts`). Absent: an army stays under arms.
   */
  footing: z
    .strictObject({
      /** The months of peace after which its men begin to go home. */
      after: z.number().min(0),
      /** The share of its men a formation sends on leave a month. */
      month: z.number().min(0).max(1),
      /** The least a formation keeps of its men. */
      least: z.number().min(0).max(1),
      /** The recruits a state takes in a year of peace, as a share of its men with the colours, while its formations are short of more men than it has on leave. */
      class: z.number().min(0).max(1),
      /** The days in which a war has them all back. */
      days: z.number().int().min(1),
      /** What of the share of its income that a state's army cost as the game began it costs in peace: under 1 where the game begins with a war. */
      starts: z.number().min(0).max(1),
      /** The same for a nation that keeps another part than the others: Russia sent nobody home after 1815, having no reserve to send its men into. */
      stays: z.record(tag, z.number().min(0).max(1)).optional(),
      /** That share for a state that came later. */
      share: z.number().min(0).max(1),
    })
    .optional(),
  /**
   * Whose people is not called up by law (ROADMAP R536, `src/sim/systems/economy.ts`): the share of another's men that its pool has at the start and grows by a month. Those not in it:
   * all of them.
   */
  recruits: z.record(tag, z.number().min(0).max(1)).optional(),
  /** The chance a week that a state of aggression 100 declares the war it has chosen (`DECLARE_P` in every other world). */
  declares: z.number().min(0).max(1),
  /** The strength of its side for each of the other's at which a state goes to war. */
  odds: z.number().min(0),
  /** The states whose neutrality the powers guarantee: of no league. */
  neutrals: z.array(tag),
  /** The pages the aims are from, by the key that an aim's `source` names. */
  sources: z.record(z.string().min(1), z.string().min(1)).optional(),
  /**
   * What each state wants of its neighbours' land, beside its cores and what it has lost in play, and from which year (none: from the start), or from one of a span of years, by the seed;
   * `ever`: in that share of the games alone, by the seed too; `dares`: the odds at which it goes to war for it, where not `odds`; `alone`: a quarrel of the two, for which nobody that guarantees the other
   * goes to war (ROADMAP R555). `note`: what of the time it stands for, for the reader; `source`: the page it is from, one of `sources`.
   * Its `spoils` it takes at a peace, and goes to no war for them (ROADMAP R535): Bavaria got the Tyrol of Napoleon, and Russia Białystok.
   */
  aims: z.record(tag, z.array(z.strictObject({ ...listedProvinces.shape, spoils: z.literal(true).optional(), ever: z.number().gt(0).lt(1).optional(), dares: z.number().gt(0).optional(), alone: z.literal(true).optional(), note: z.string().optional(), source: z.string().optional(), from: z.union([z.number().int(), z.tuple([z.number().int(), z.number().int()]).refine(([a, b]) => a < b, 'the first year before the last')]).optional() })).min(1)),
});
export type WarfareFile = z.infer<typeof WarfareFile>;

/**
 * The fortress towns of a scenario's time (ROADMAP R528, SPEC §7.8): what they are in its world is `src/sim/fortresses.ts`'s and `src/sim/systems/sieges.ts`'s. Where two
 * are on one cell of a small map the first in the file stands.
 */
export const FortressFile = z.strictObject({
  comment: z.string().optional(),
  /** Where it is told that a place was a fortress of the time, by the short name the list gives it. */
  sources: z.record(z.string().min(1), z.string().min(1)),
  fortresses: z
    .array(
      z.strictObject({
        name: z.string().min(1),
        /** Its place, where it is no town of the scenario's list. */
        lonLat: lonLat.optional(),
        /** The days it holds out against three times the men in it: no siege is shorter than half of them (`spentADay`). */
        holds: z.number().int().min(14).max(365),
        /** Its own men, who are no formation of its holder's. */
        garrison: z.number().int().min(500).max(50_000),
        /** It stands in the sea, a neck of land or a bridge its only way to the rest: while ships come to it no guns bring it down, hunger alone when they do not (ROADMAP R536: Cádiz, Gibraltar). */
        sea: z.literal(true).optional(),
        /** It goes over with its land when that rises; none: it stays its ruler's. */
        rises: z.literal(true).optional(),
        source: z.string().min(1),
      }),
    )
    .min(1),
});
export type FortressFile = z.infer<typeof FortressFile>;
export type FortressDef = FortressFile['fortresses'][number];

/** The states of one people that may unite, and round whom (ROADMAP R529, SPEC §7.8): what the rules do is `src/sim/unions.ts`'s. */
export const UnionsFile = z.strictObject({
  comment: z.string().optional(),
  unions: z
    .array(
      z.strictObject({
        id: z.string().regex(/^[a-z]+$/),
        /** The state the others join. */
        lead: tag,
        /** The dead nation whose cores are its people's land, but what is in `without`. */
        people: tag,
        without: listedProvinces.optional(),
        states: z.array(tag).min(1),
        /** The powers that keep them apart, and whose victory over one counts: the side's the lead is on, or anybody's. */
        against: z.array(tag).min(1),
        opens: z.enum(['lead', 'any']),
        /** Where anybody's counts, whether the lead goes to war for it all the same (ROADMAP R555); where the lead's side's alone does, it always does. */
        fights: z.literal(true).optional(),
        /** The strength of its side for each of the other's at which the lead goes to war with one of `against`; none: `warfare.json`'s `odds`, as for any war. Of two, one between them by the seed (ROADMAP R555). */
        dares: z.union([z.number().gt(0), z.tuple([z.number().gt(0), z.number().gt(0)]).refine(([a, b]) => a < b, 'the less before the more')]).optional(),
        /** Who may stand by the lead against one of them: the chance a year that it offers to, in what share of the games it ever does (`ever`, by the seed), the years the offer holds, and the lead's land it asks for it. */
        friends: z
          .array(z.strictObject({ nation: tag, against: tag, chance: z.number().min(0).max(1), ever: z.number().gt(0).lt(1).optional(), years: z.number().int().min(1), price: z.array(z.string()).min(1).optional() }))
          .optional(),
        /** The share of the lead's land with which a state is its equal: it does not join of itself, it has to be beaten. */
        equal: z.number().gt(0),
        /** Who does not join of itself in that share of the games, by the seed, whatever its land, and in the others does, if it has less than the lead (ROADMAP R555). */
        stands: z.record(tag, z.number().gt(0).lt(1)).optional(),
        /** The chance a month that the smallest of its states joins the lead, the way open; of a larger one the less the nearer its land comes to `equal` of the lead's. */
        pace: z.number().min(0).max(1),
        /** The share of its people's land from which the lead has the name and the flag of `as` (`nation.<as>`, `flags.json`). */
        share: z.number().gt(0).max(1),
        as: tag,
      }),
    )
    .min(1),
});
export type UnionsFile = z.infer<typeof UnionsFile>;
export type UnionDef = UnionsFile['unions'][number];
/** The identities a file of risings gives: the names and flags states take (`nation.<tag>`, `flags.json`). */
export const risingIdentities = (r: RisingsFile): string[] => [...new Set(r.risings.flatMap((x) => [...(x.kind === 'government' && x.as ? [x.as] : []), ...(x.help ?? []).flatMap((h) => (h.as ? [h.as] : []))]))];

/** The tags an event names. */
export function timelineTags(e: TimelineEvent): string[] {
  switch (e.kind) {
    case 'cityName':
      return [];
    case 'war':
      return [...e.attackers, ...e.defenders, ...(e.without ?? []), ...(e.beside ?? [])];
    case 'join':
      return [e.nation, e.beside, e.against, ...(e.without ?? [])];
    case 'peace':
      return [e.a, e.b];
    case 'annex':
      return [e.annexer, e.target];
    case 'puppet':
      return [e.overlord, e.subject];
    case 'release':
      return [e.subject];
    case 'allianceJoin':
      return [e.nation, e.leader];
    case 'allianceLeave':
      return [e.nation];
    case 'allianceEnd':
      return [e.leader];
    case 'guarantee':
      return [e.guarantor, e.target];
    case 'transfer':
      return [e.to, ...e.from];
    case 'occupy':
      return [e.by, ...e.of];
    case 'born':
      return [e.nation, ...e.from];
    case 'objective':
    case 'buff':
    case 'forces':
    case 'redeploy':
    case 'withdraw':
    case 'nuke':
    case 'bomb':
    case 'regime':
    case 'capital':
    case 'rename':
      return [e.nation];
    case 'hold':
      return [...e.sides[0], ...e.sides[1]];
    case 'leave':
      return [...e.nations, e.against];
  }
}

/** Paths are relative to `data/`, with `/` separators. */
export const DATA_FILES: readonly { pattern: RegExp; schema: z.ZodType }[] = [
  { pattern: /^terrain\.json$/, schema: TerrainFile },
  { pattern: /^combat\.json$/, schema: CombatFile },
  { pattern: /^units\/[a-z0-9_]+\.json$/, schema: UnitsFile },
  { pattern: /^tech\/[a-z0-9_]+\.json$/, schema: TechFile },
  { pattern: /^traits\/[a-z0-9_]+\.json$/, schema: TraitsFile },
  { pattern: /^buildings\/[a-z0-9_]+\.json$/, schema: BuildingsFile },
  { pattern: /^templates\/[a-z0-9_]+\.json$/, schema: TemplatesFile },
  { pattern: /^maps\/[a-z0-9_]+\/map\.json$/, schema: MapMeta },
  { pattern: /^maps\/[a-z0-9_]+\/straits\.json$/, schema: StraitsFile },
  { pattern: /^maps\/[a-z0-9_]+\/seas\.json$/, schema: SeasFile },
  { pattern: /^maps\/[a-z0-9_]+\/ice\.json$/, schema: IceFile },
  { pattern: /^maps\/[a-z0-9_]+\/passages\.json$/, schema: PassagesFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/scenario\.json$/, schema: ScenarioMeta },
  { pattern: /^scenarios\/[a-z0-9_]+\/nations\.json$/, schema: NationsFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/timeline\.json$/, schema: TimelineFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/risings\.json$/, schema: RisingsFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/commanders\.json$/, schema: CommandersFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/warfare\.json$/, schema: WarfareFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/unions\.json$/, schema: UnionsFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/fortresses\.json$/, schema: FortressFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/hats\.json$/, schema: HatsFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/ownership\.json$/, schema: OwnershipFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/provinces\.json$/, schema: ProvincesFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/diplomacy\.json$/, schema: DiplomacyFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/city-rules\.json$/, schema: CityRulesFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/flags\.json$/, schema: FlagsFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/oob\.json$/, schema: OobFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/economy\.json$/, schema: EconomyFile },
  { pattern: /^flags\/presets\.json$/, schema: FlagPresetsFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/cities\.json$/, schema: CitiesFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/ports\.json$/, schema: PortsFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/airbases\.json$/, schema: AirbasesFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/air\.json$/, schema: AirFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/fleets\.json$/, schema: FleetsFile },
  { pattern: /^scenarios\/[a-z0-9_]+\/heroes\.json$/, schema: HeroesFile },
];

export function schemaFor(file: string): z.ZodType | undefined {
  return DATA_FILES.find((d) => d.pattern.test(file))?.schema;
}

/** `types[2].stats.speed_kmh` from a zod issue path. */
export function formatPath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const p of path) out += typeof p === 'number' ? `[${p}]` : out === '' ? String(p) : `.${String(p)}`;
  return out === '' ? '(root)' : out;
}

/** Validates one file against its schema; returns readable errors (empty = valid). */
export function validateFile(file: string, json: unknown): string[] {
  const schema = schemaFor(file);
  if (!schema) return [`${file}: no schema matches this path (add it to DATA_FILES in src/sim/data/schemas.ts)`];
  const r = schema.safeParse(json);
  return r.success ? [] : r.error.issues.map((i) => `${file}: ${formatPath(i.path)}: ${i.message}`);
}

/** Every i18n key a data set references (for the catalog check, which lives outside the sim). */
export function collectKeys(files: Readonly<Record<string, unknown>>): string[] {
  const keys: string[] = [];
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v !== null && typeof v === 'object') {
      for (const k of Object.keys(v).sort()) {
        const x = (v as Record<string, unknown>)[k];
        if ((k === 'nameKey' || k === 'descKey') && typeof x === 'string') keys.push(x);
        else walk(x);
      }
    }
  };
  for (const f of Object.keys(files).sort()) walk(files[f]);
  return keys;
}

/**
 * Validates a whole data set (`files`: path relative to data/ → parsed JSON). Runs every file's
 * schema, then the cross-file checks (only on files that passed their schema).
 */
export function validateDataSet(files: Readonly<Record<string, unknown>>): string[] {
  const errors: string[] = [];
  const ok: Record<string, unknown> = {};
  for (const f of Object.keys(files).sort()) {
    const e = validateFile(f, files[f]);
    if (e.length) errors.push(...e);
    else ok[f] = files[f];
  }
  const of = <T>(re: RegExp): [string, T][] =>
    Object.keys(ok).filter((f) => re.test(f)).map((f) => [f, ok[f] as T]);

  // Unique ids across all files of a kind.
  const unique = <T extends { id: string }>(kind: string, entries: [string, T[]][]): Map<string, T> => {
    const seen = new Map<string, T>();
    const where = new Map<string, string>();
    for (const [f, list] of entries) {
      list.forEach((x, i) => {
        if (seen.has(x.id)) errors.push(`${f}: ${kind}[${i}].id: duplicate id '${x.id}' (also in ${where.get(x.id)})`);
        seen.set(x.id, x);
        where.set(x.id, f);
      });
    }
    return seen;
  };

  const terrainFiles = of<z.infer<typeof TerrainFile>>(/^terrain\.json$/);
  for (const [f, t] of terrainFiles) {
    const got = t.terrain.map((x) => x.id).join(',');
    if (got !== TERRAIN_IDS.join(',')) errors.push(`${f}: terrain: must list every class once, in enum order: ${TERRAIN_IDS.join(', ')}`);
  }

  const techs = unique('techs', of<z.infer<typeof TechFile>>(/^tech\//).map(([f, x]) => [f, x.techs]));
  for (const [f, x] of of<z.infer<typeof TechFile>>(/^tech\//)) {
    x.techs.forEach((t, i) =>
      t.prereqs.forEach((p, j) => {
        const pre = techs.get(p);
        if (!pre) errors.push(`${f}: techs[${i}].prereqs[${j}]: unknown tech '${p}'`);
        else if (pre.year > t.year) errors.push(`${f}: techs[${i}].prereqs[${j}]: '${p}' (${pre.year}) is later than '${t.id}' (${t.year})`);
      }),
    );
  }
  // Acyclic: depth-first search with colours, ids visited in sorted order for stable messages.
  const state = new Map<string, 1 | 2>();
  const visit = (tid: string, stack: string[]): void => {
    const s = state.get(tid);
    if (s === 2) return;
    if (s === 1) {
      errors.push(`tech: prerequisite cycle ${[...stack.slice(stack.indexOf(tid)), tid].join(' → ')}`);
      return;
    }
    state.set(tid, 1);
    for (const p of techs.get(tid)?.prereqs ?? []) if (techs.has(p)) visit(p, [...stack, tid]);
    state.set(tid, 2);
  };
  for (const tid of [...techs.keys()].sort()) visit(tid, []);

  const unitFiles = of<z.infer<typeof UnitsFile>>(/^units\//);
  unique('types', unitFiles.map(([f, x]) => [f, x.types]));
  for (const [f, x] of unitFiles) {
    x.types.forEach((u, i) => {
      if (u.techReq !== undefined && !techs.has(u.techReq)) errors.push(`${f}: types[${i}].techReq: unknown tech '${u.techReq}'`);
    });
  }

  const traitFiles = of<z.infer<typeof TraitsFile>>(/^traits\//);
  const traits = unique('traits', traitFiles.map(([f, x]) => [f, x.traits]));
  for (const [f, x] of traitFiles) {
    x.traits.forEach((t, i) =>
      t.excludes.forEach((e, j) => {
        const other = traits.get(e);
        if (!other) errors.push(`${f}: traits[${i}].excludes[${j}]: unknown trait '${e}'`);
        else if (!other.excludes.includes(t.id)) errors.push(`${f}: traits[${i}].excludes[${j}]: '${e}' does not exclude '${t.id}' back`);
        if (e === t.id) errors.push(`${f}: traits[${i}].excludes[${j}]: a trait cannot exclude itself`);
      }),
    );
  }

  unique('buildings', of<z.infer<typeof BuildingsFile>>(/^buildings\//).map(([f, x]) => [f, x.buildings]));

  const unitDomain = new Map(unitFiles.flatMap(([, x]) => x.types.map((u) => [u.id, u.domain] as const)));
  const unitIds = new Set(unitDomain.keys());
  /** The heroes' unit types (PLAN 7.184), and the templates of one. */
  const heroUnits = new Set(unitFiles.flatMap(([, x]) => x.types.filter((u) => u.hero === true).map((u) => u.id)));
  const heroTemplates = new Set<string>();
  /** A template's domain (PLAN 4.2a): that of its first element's unit type. */
  const templateDomain = new Map<string, string>();
  const templateFiles = of<z.infer<typeof TemplatesFile>>(/^templates\//);
  const templates = unique('templates', templateFiles.map(([f, x]) => [f, x.templates]));
  for (const [f, x] of templateFiles) {
    x.templates.forEach((t, i) =>
      t.elements.forEach((e, j) => {
        if (!unitIds.has(e.type)) errors.push(`${f}: templates[${i}].elements[${j}].type: unknown unit type '${e.type}'`);
        if (heroUnits.has(e.type)) heroTemplates.add(t.id);
        const domain = unitDomain.get(e.type);
        if (domain === undefined) return;
        const first = templateDomain.get(t.id) ?? domain;
        templateDomain.set(t.id, first);
        if (domain !== first) errors.push(`${f}: templates[${i}].elements[${j}].type: '${e.type}' is a ${domain} unit in a ${first} template`);
      }),
    );
  }

  const maps = new Map<string, MapMeta>();
  for (const [f, m] of of<MapMeta>(/^maps\/[a-z0-9_]+\/map\.json$/)) {
    const dir = f.split('/')[1];
    if (m.id !== dir) errors.push(`${f}: id: '${m.id}' must match its directory '${dir}'`);
    maps.set(m.id, m);
  }
  for (const [f, st] of of<z.infer<typeof StraitsFile>>(/^maps\/[a-z0-9_]+\/straits\.json$/)) {
    const dir = f.split('/')[1]!;
    if (!(`maps/${dir}/map.json` in files)) errors.push(`${f}: no map.json next to this file`);
    unique('straits', [[f, st.straits]]);
  }
  for (const [f, ice] of of<z.infer<typeof IceFile>>(/^maps\/[a-z0-9_]+\/ice\.json$/)) {
    const dir = f.split('/')[1]!;
    const seas = ok[`maps/${dir}/seas.json`] as z.infer<typeof SeasFile> | undefined;
    if (!seas) {
      errors.push(`${f}: no seas.json next to this file`);
      continue;
    }
    const names = new Set(seas.seas.map((s) => s.name));
    const seen = new Set<string>();
    ice.closed.forEach((name, i) => {
      if (!names.has(name)) errors.push(`${f}: closed[${i}]: '${name}' is no sea of maps/${dir}/seas.json`);
      if (seen.has(name)) errors.push(`${f}: closed[${i}]: '${name}' twice`);
      seen.add(name);
    });
  }
  /** The flags files that have a flag of each tag. */
  const flown = new Map<string, string[]>();
  for (const [f, x] of of<FlagsFile>(/^scenarios\/[a-z0-9_]+\/flags\.json$/)) for (const t of Object.keys(x.flags)) flown.set(t, [...(flown.get(t) ?? []), f]);
  for (const [f, nf] of of<z.infer<typeof NationsFile>>(/^scenarios\/[a-z0-9_]+\/nations\.json$/)) {
    const tags = new Map<string, number>();
    nf.nations.forEach((n, i) => {
      if (tags.has(n.tag)) errors.push(`${f}: nations[${i}].tag: duplicate tag '${n.tag}' (also nations[${tags.get(n.tag)}])`);
      tags.set(n.tag, i);
    });
    // Traits exist and are compatible; puppet relations are one level deep and point at the living.
    const byTag = new Map(nf.nations.map((n) => [n.tag, n]));
    nf.nations.forEach((n, i) => {
      n.traits.forEach((t, j) => {
        const def = traits.get(t);
        if (!def) errors.push(`${f}: nations[${i}].traits[${j}]: unknown trait '${t}'`);
        else for (const e of def.excludes) if (n.traits.includes(e)) errors.push(`${f}: nations[${i}].traits: '${t}' excludes '${e}'`);
      });
      n.techs?.forEach((t, j) => {
        if (!techs.has(t)) errors.push(`${f}: nations[${i}].techs[${j}]: unknown tech '${t}'`);
      });
      if (n.overlord) {
        const o = byTag.get(n.overlord.tag);
        if (!o) errors.push(`${f}: nations[${i}].overlord.tag: unknown nation '${n.overlord.tag}'`);
        else if (o.tag === n.tag) errors.push(`${f}: nations[${i}].overlord.tag: a nation cannot be its own overlord`);
        else if (o.overlord) errors.push(`${f}: nations[${i}].overlord.tag: '${o.tag}' is itself a puppet`);
        else if (o.alive === false || n.alive === false) errors.push(`${f}: nations[${i}].overlord: dead nations have no puppet relations`);
      }
    });
    const dipF = f.replace(/nations\.json$/, 'diplomacy.json');
    const dip = ok[dipF] as DiplomacyFile | undefined;
    if (dip) {
      const living = (t: string, where: string): void => {
        const n = byTag.get(t);
        if (!n) errors.push(`${dipF}: ${where}: unknown nation '${t}'`);
        else if (n.alive === false) errors.push(`${dipF}: ${where}: '${t}' is not alive`);
      };
      const inAlliance = new Map<string, string>();
      dip.alliances.forEach((a, i) => {
        living(a.leader, `alliances[${i}].leader`);
        if (!a.members.includes(a.leader)) errors.push(`${dipF}: alliances[${i}].leader: '${a.leader}' is not a member`);
        a.members.forEach((m, j) => {
          living(m, `alliances[${i}].members[${j}]`);
          if (inAlliance.has(m)) errors.push(`${dipF}: alliances[${i}].members[${j}]: '${m}' is already in '${inAlliance.get(m)}'`);
          inAlliance.set(m, a.id);
        });
      });
      dip.guarantees.forEach((g, i) => {
        living(g.guarantor, `guarantees[${i}].guarantor`);
        living(g.target, `guarantees[${i}].target`);
        if (g.guarantor === g.target) errors.push(`${dipF}: guarantees[${i}]: a nation cannot guarantee itself`);
      });
      dip.wars.forEach((war, i) => {
        war.attackers.forEach((t, j) => living(t, `wars[${i}].attackers[${j}]`));
        war.defenders.forEach((t, j) => {
          living(t, `wars[${i}].defenders[${j}]`);
          if (war.attackers.includes(t)) errors.push(`${dipF}: wars[${i}].defenders[${j}]: '${t}' is on both sides`);
        });
        if (war.rising !== undefined && ![war.attackers, war.defenders].some((side) => side.length === 1 && side[0] === war.rising)) errors.push(`${dipF}: wars[${i}].rising: '${war.rising}' is alone on neither side`);
      });
    }
    const citF = f.replace(/nations\.json$/, 'cities.json');
    const cit = ok[citF] as CitiesFile | undefined;
    if (cit) {
      const capitalOf = new Map<string, number>();
      cit.cities.forEach((c, i) => {
        if (c.of !== undefined && !byTag.has(c.of)) errors.push(`${citF}: cities[${i}].of: '${c.of}' is no nation of this scenario`);
        if (c.capitalOf === undefined) return;
        const n = byTag.get(c.capitalOf);
        if (!n || n.alive === false) errors.push(`${citF}: cities[${i}].capitalOf: '${c.capitalOf}' is not a living nation`);
        else if (n.capital.name !== c.name) errors.push(`${citF}: cities[${i}].name: '${c.name}' is not ${n.tag}'s capital '${n.capital.name}'`);
        if (capitalOf.has(c.capitalOf)) errors.push(`${citF}: cities[${i}].capitalOf: '${c.capitalOf}' already has a capital (cities[${capitalOf.get(c.capitalOf)}])`);
        capitalOf.set(c.capitalOf, i);
      });
      nf.nations.forEach((n, i) => {
        if (n.alive !== false && !capitalOf.has(n.tag)) errors.push(`${citF}: no capital city for nations[${i}] '${n.tag}'`);
      });
    }
    const flF = f.replace(/nations\.json$/, 'flags.json');
    const fl = ok[flF] as FlagsFile | undefined;
    if (fl) {
      // A tag has one flag in every scenario (`flagStore.ts`): a nation 1938 has too flies that one.
      nf.nations.forEach((n, i) => {
        const of = flown.get(n.tag);
        if (!of) errors.push(`${flF}: flags: no flag for nations[${i}] '${n.tag}'`);
        else if (of.length > 1) errors.push(`${flF}: flags.${n.tag}: a flag in ${of.join(' and ')}`);
      });
      // The identities its timeline gives (R62i4, `rename`), or its risings (R521) and its unions (R529), have their flags here too.
      const tl = ok[f.replace(/nations\.json$/, 'timeline.json')] as TimelineFile | undefined;
      const rs = ok[f.replace(/nations\.json$/, 'risings.json')] as RisingsFile | undefined;
      const un = ok[f.replace(/nations\.json$/, 'unions.json')] as UnionsFile | undefined;
      const identities = new Set([...(tl?.events ?? []).flatMap((e) => (e.kind === 'rename' ? [e.as] : [])), ...(rs ? risingIdentities(rs) : []), ...(un?.unions.map((u) => u.as) ?? [])]);
      for (const t of Object.keys(fl.flags).sort()) if (!byTag.has(t) && !identities.has(t)) errors.push(`${flF}: flags.${t}: unknown nation`);
      for (const t of [...identities].sort()) if (!fl.flags[t]) errors.push(`${flF}: flags: no flag for the identity '${t}' its ${rs ? 'risings or unions give' : 'timeline gives'}`);
      const presets = (ok['flags/presets.json'] as { presets: Record<string, unknown> } | undefined)?.presets ?? {};
      const walk = (layers: readonly FlagLayerT[], where: string): void => {
        layers.forEach((l, i) => {
          if (l.t === 'preset' && !(l.name in presets)) errors.push(`${flF}: ${where}[${i}].name: unknown flag preset '${l.name}'`);
          if (l.t === 'canton') walk(l.layers, `${where}[${i}].layers`);
        });
      };
      for (const t of Object.keys(fl.flags).sort()) walk(fl.flags[t]!.layers, `flags.${t}.layers`);
    }
    const oobF = f.replace(/nations\.json$/, 'oob.json');
    const oob = ok[oobF] as z.infer<typeof OobFile> | undefined;
    if (oob) {
      oob.groups.forEach((g, i) => {
        const n = byTag.get(g.nation);
        if (!n || n.alive === false) errors.push(`${oobF}: groups[${i}].nation: '${g.nation}' is not a living nation`);
        if (!templates.has(g.template)) errors.push(`${oobF}: groups[${i}].template: unknown template '${g.template}'`);
        else if ((templateDomain.get(g.template) ?? 'land') !== 'land') errors.push(`${oobF}: groups[${i}].template: '${g.template}' is no land template: the groups of this file are placed on land`);
      });
    }
    // The fleets (PLAN 4.2b): of the sea, each at a naval base that its nation holds, or a puppet of it, or one on its side in a war of the start, whose
    // harbours feed it as its own do (`supply.ts`; Villeneuve lay at Cádiz: ROADMAP R535).
    const fleetsF = f.replace(/nations\.json$/, 'fleets.json');
    const fleets = ok[fleetsF] as z.infer<typeof FleetsFile> | undefined;
    if (fleets) {
      const portsF = f.replace(/nations\.json$/, 'ports.json');
      const ports = (ok[portsF] as z.infer<typeof PortsFile> | undefined)?.ports;
      if (!ports) errors.push(`${fleetsF}: no valid ports.json next to this file`);
      const sameSide = (a: string, b: string): boolean => dip?.wars.some((w) => [w.attackers, w.defenders].some((side) => side.includes(a) && side.includes(b))) ?? false;
      fleets.groups.forEach((g, i) => {
        const n = byTag.get(g.nation);
        if (!n || n.alive === false) errors.push(`${fleetsF}: groups[${i}].nation: '${g.nation}' is not a living nation`);
        if (!templates.has(g.template)) errors.push(`${fleetsF}: groups[${i}].template: unknown template '${g.template}'`);
        else if (templateDomain.get(g.template) !== 'sea') errors.push(`${fleetsF}: groups[${i}].template: '${g.template}' is no sea template: the groups of this file are placed on water`);
        if (!ports) return;
        const rows = ports.filter((p) => p.name === g.port);
        if (rows.length !== 1) errors.push(`${fleetsF}: groups[${i}].port: ${rows.length === 0 ? `no port '${g.port}'` : `${rows.length} ports named '${g.port}'`} in ${portsF}`);
        else if (rows[0]!.navalBase < 1) errors.push(`${fleetsF}: groups[${i}].port: '${g.port}' is no naval base`);
        else if (rows[0]!.nation !== g.nation && (rows[0]!.nation === undefined || (byTag.get(rows[0]!.nation)?.overlord?.tag !== g.nation && !sameSide(rows[0]!.nation, g.nation))))
          errors.push(`${fleetsF}: groups[${i}].port: '${g.port}' is held by '${rows[0]!.nation ?? 'no nation'}', neither '${g.nation}' nor a puppet of it`);
      });
    }
    // The heroes (PLAN 7.184): a hero template of its domain, of a living nation; one of each domain a nation; a sea hero at its nation's naval base.
    const heroesF = f.replace(/nations\.json$/, 'heroes.json');
    const heroes = ok[heroesF] as z.infer<typeof HeroesFile> | undefined;
    if (heroes) {
      const ports = (ok[f.replace(/nations\.json$/, 'ports.json')] as z.infer<typeof PortsFile> | undefined)?.ports ?? [];
      const seen = new Set<string>();
      heroes.heroes.forEach((h, i) => {
        const n = byTag.get(h.nation);
        if (!n || n.alive === false) errors.push(`${heroesF}: heroes[${i}].nation: '${h.nation}' is not a living nation`);
        if (seen.has(`${h.nation} ${h.domain}`)) errors.push(`${heroesF}: heroes[${i}]: a second ${h.domain} hero of '${h.nation}'`);
        seen.add(`${h.nation} ${h.domain}`);
        if (!templates.has(h.template)) errors.push(`${heroesF}: heroes[${i}].template: unknown template '${h.template}'`);
        else if (!heroTemplates.has(h.template)) errors.push(`${heroesF}: heroes[${i}].template: '${h.template}' is no hero's`);
        else if (templateDomain.get(h.template) !== h.domain) errors.push(`${heroesF}: heroes[${i}].template: '${h.template}' is no ${h.domain} template`);
        if (h.domain === 'land') {
          if (h.port !== undefined) errors.push(`${heroesF}: heroes[${i}].port: a land hero starts at its capital`);
          return;
        }
        const rows = ports.filter((q) => q.name === h.port);
        if (rows.length !== 1) errors.push(`${heroesF}: heroes[${i}].port: ${rows.length === 0 ? `no port '${h.port ?? ''}'` : `${rows.length} ports named '${h.port ?? ''}'`}`);
        else if (rows[0]!.navalBase < 1 || rows[0]!.nation !== h.nation) errors.push(`${heroesF}: heroes[${i}].port: '${h.port ?? ''}' is no naval base of '${h.nation}'`);
      });
    }
    const own = ok[f.replace(/nations\.json$/, 'ownership.json')] as OwnershipFile | undefined;
    if (!own) continue;
    const of2 = f.replace(/nations\.json$/, 'ownership.json');
    const check = (t: string | null, where: string): void => {
      if (t !== null && !tags.has(t)) errors.push(`${of2}: ${where}: unknown nation '${t}'`);
    };
    for (const k of Object.keys(own.byCountry).sort()) check(own.byCountry[k]!, `byCountry.${k}`);
    for (const k of Object.keys(own.byProvince).sort()) check(own.byProvince[k]!, `byProvince.${k}`);
    own.regions.forEach((r, i) => {
      check(r.owner, `regions[${i}].owner`);
      r.onlyFrom.forEach((t, j) => check(t, `regions[${i}].onlyFrom[${j}]`));
    });
    own.occupation.forEach((o, i) => {
      check(o.controller, `occupation[${i}].controller`);
      check(o.owner, `occupation[${i}].owner`);
    });
  }
  for (const [f] of of<unknown>(/^scenarios\/[a-z0-9_]+\/(ownership|diplomacy|cities|flags|oob|fleets|heroes)\.json$/)) {
    if (!(f.replace(/(ownership|diplomacy|cities|flags|oob|fleets|heroes)\.json$/, 'nations.json') in ok)) errors.push(`${f}: no valid nations.json next to this file`);
  }
  for (const [f, s] of of<ScenarioMeta>(/^scenarios\/[a-z0-9_]+\/scenario\.json$/)) {
    const dir = f.split('/')[1];
    if (s.id !== dir) errors.push(`${f}: id: '${s.id}' must match its directory '${dir}'`);
    const m = maps.get(s.map);
    if (!m) errors.push(`${f}: map: unknown map '${s.map}'`);
    else if (s.size !== undefined && !m.sizes.some((z) => z.id === s.size)) errors.push(`${f}: size: map '${s.map}' has no size '${s.size}'`);
    if (m && s.settings.loopingMap && !m.wrapX) errors.push(`${f}: settings.loopingMap: map '${s.map}' does not wrap`);
    if (s.base !== undefined && !(`scenarios/${s.base}/scenario.json` in ok)) errors.push(`${f}: base: no scenario '${s.base}'`);
  }
  // Commanders (ROADMAP R553): of its scenario's nations, each once, in service after the start and for some time.
  for (const [f, r] of of<CommandersFile>(/^scenarios\/[a-z0-9_]+\/commanders\.json$/)) {
    const dir = f.split('/')[1]!;
    const tags = new Set((ok[`scenarios/${dir}/nations.json`] as z.infer<typeof NationsFile> | undefined)?.nations.map((n) => n.tag) ?? []);
    const start = (ok[`scenarios/${dir}/scenario.json`] as ScenarioMeta | undefined)?.startDate ?? '';
    const seen = new Set<string>();
    r.commanders.forEach((c, i) => {
      const at = `${f}: commanders[${i}] (${c.id})`;
      if (seen.has(c.id)) errors.push(`${at}: the id is used twice`);
      seen.add(c.id);
      if (!tags.has(c.nation)) errors.push(`${at}: unknown nation '${c.nation}'`);
      if (c.from !== undefined && c.from <= start) errors.push(`${at}: ${c.from} is not after the scenario's start`);
      if (c.until !== undefined && c.until <= (c.from ?? start)) errors.push(`${at}: he leaves before he comes`);
      if (c.dies && c.until === undefined) errors.push(`${at}: he dies on no day`);
    });
  }
  // Risings (ROADMAP R521): of its scenario's nations, each after those it answers, on land it names once, with troops there are.
  for (const [f, r] of of<RisingsFile>(/^scenarios\/[a-z0-9_]+\/risings\.json$/)) {
    const dir = f.split('/')[1]!;
    const nations = new Map((ok[`scenarios/${dir}/nations.json`] as z.infer<typeof NationsFile> | undefined)?.nations.map((n) => [n.tag, n]) ?? []);
    const start = (ok[`scenarios/${dir}/scenario.json`] as ScenarioMeta | undefined)?.startDate ?? '';
    const before = new Set<string>();
    r.risings.forEach((x, i) => {
      const at = `${f}: risings[${i}] (${x.id})`;
      if (before.has(x.id)) errors.push(`${at}: the id is used twice`);
      for (const a of x.after ?? []) if (!before.has(a)) errors.push(`${at}: answers '${a}', which is not above it`);
      if ((x.after === undefined) !== (x.without === undefined)) errors.push(`${at}: 'after' and 'without' go together`);
      before.add(x.id);
      if (x.date < start) errors.push(`${at}: ${x.date} is before the scenario's start`);
      const alive = (t: string, want: boolean): void => {
        const n = nations.get(t);
        if (!n) errors.push(`${at}: unknown nation '${t}'`);
        else if ((n.alive !== false) !== want) errors.push(`${at}: '${t}' is ${want ? 'no living nation' : 'alive'} at the start`);
      };
      alive(x.nation, x.kind !== 'people');
      if (x.kind === 'people') {
        alive(x.from, true);
        if (x.provinces && !x.provinces.includes(x.seat)) errors.push(`${at}: its seat '${x.seat}' is not in its provinces`);
      }
      if (x.kind === 'government') for (const t of x.also ?? []) alive(t, true);
      if (x.kind === 'vassal' && nations.get(x.nation)?.overlord === undefined) errors.push(`${at}: '${x.nation}' has no overlord`);
      for (const b of x.beside ?? []) alive(b.nation, true);
      const sides = [x.nation, ...(x.kind === 'war' ? [x.on] : x.kind === 'people' ? [x.from] : []), ...(x.beside ?? []).map((b) => b.nation)];
      if (new Set(sides).size !== sides.length) errors.push(`${at}: a nation is in its war twice`);
      if (x.kind === 'government' && (x.beside || x.joins)) errors.push(`${at}: a government that falls has no war of its own to stand beside it in`);
      if (x.joins && !x.beside) errors.push(`${at}: it joins nobody`);
      if (x.kind === 'war') {
        alive(x.on, true);
        // Who comes days later comes to those who rose (`helpComes`); a power's friends come with it.
        if (x.help && !x.people) errors.push(`${at}: 'help' is for a people's war, 'beside' for a power's`);
      }
      for (const h of x.help ?? []) {
        alive(h.nation, true);
        if (h.days[0] > h.days[1] || (h.until && (h.until[0] > h.until[1] || h.until[0] <= h.days[1]))) errors.push(`${at}: help of '${h.nation}': its days are not in order`);
      }
      for (const t of Object.keys(x.raises ?? {})) if (!templates.has(t)) errors.push(`${at}: raises: unknown template '${t}'`);
    });
  }
  // The aims of a scenario's rules of war (ROADMAP R526): of its nations.
  for (const [f, r] of of<WarfareFile>(/^scenarios\/[a-z0-9_]+\/warfare\.json$/)) {
    const known = new Set((ok[f.replace(/warfare\.json$/, 'nations.json')] as z.infer<typeof NationsFile> | undefined)?.nations.map((n) => n.tag) ?? []);
    for (const t of [...Object.keys(r.aims), ...r.neutrals]) if (!known.has(t)) errors.push(`${f}: unknown nation '${t}'`);
    for (const [t, l] of Object.entries(r.aims)) for (const a of l) if (a.source !== undefined && !(a.source in (r.sources ?? {}))) errors.push(`${f}: an aim of '${t}': no source '${a.source}'`);
  }
  // Whose foot wears what (ROADMAP R557): nations of its table.
  for (const [f, r] of of<HatsFile>(/^scenarios\/[a-z0-9_]+\/hats\.json$/)) {
    const known = new Set((ok[f.replace(/hats\.json$/, 'nations.json')] as z.infer<typeof NationsFile> | undefined)?.nations.map((n) => n.tag) ?? []);
    for (const h of r.hats) if (h.nation !== undefined && !known.has(h.nation)) errors.push(`${f}: unknown nation '${h.nation}'`);
  }
  // The states that may unite (ROADMAP R529): nations of its table, a state in one union and once, none its own keeper or friend.
  for (const [f, r] of of<UnionsFile>(/^scenarios\/[a-z0-9_]+\/unions\.json$/)) {
    const known = new Set((ok[f.replace(/unions\.json$/, 'nations.json')] as z.infer<typeof NationsFile> | undefined)?.nations.map((n) => n.tag) ?? []);
    const seen = new Set<string>();
    r.unions.forEach((u, i) => {
      const at = `${f}: unions[${i}] (${u.id})`;
      for (const t of [u.lead, u.people, ...u.states, ...u.against, ...(u.friends ?? []).map((x) => x.nation)]) if (!known.has(t)) errors.push(`${at}: unknown nation '${t}'`);
      for (const t of [u.lead, ...u.states]) {
        if (seen.has(t)) errors.push(`${at}: '${t}' is of a union already`);
        seen.add(t);
      }
      for (const t of u.against) if (t === u.lead || u.states.includes(t)) errors.push(`${at}: '${t}' keeps itself apart`);
      for (const x of u.friends ?? []) {
        if (!u.against.includes(x.against)) errors.push(`${at}: a friend against '${x.against}', which keeps nobody apart`);
        if (x.nation === u.lead || u.against.includes(x.nation)) errors.push(`${at}: '${x.nation}' is no friend of the lead's`);
      }
    });
  }
  // The fortresses of a scenario's time (ROADMAP R528): each once, a town of its list or a place of its own, with a source there is.
  for (const [f, r] of of<FortressFile>(/^scenarios\/[a-z0-9_]+\/fortresses\.json$/)) {
    const towns = new Set((ok[f.replace(/fortresses\.json$/, 'cities.json')] as z.infer<typeof CitiesFile> | undefined)?.cities.map((c) => c.name) ?? []);
    const named = new Set<string>();
    for (const x of r.fortresses) {
      if (named.has(x.name)) errors.push(`${f}: '${x.name}' is in it twice`);
      named.add(x.name);
      if (towns.has(x.name) === (x.lonLat !== undefined)) errors.push(`${f}: '${x.name}' is ${x.lonLat ? 'a town of the list, with a place of its own' : 'no town of the list, and has no place'}`);
      if (!(x.source in r.sources)) errors.push(`${f}: '${x.name}': no source '${x.source}'`);
    }
  }
  // A timeline (ROADMAP R62b): its events in date order, naming the nations of its scenario's table (its base's, then
  // its own).
  for (const [f, t] of of<TimelineFile>(/^scenarios\/[a-z0-9_]+\/timeline\.json$/)) {
    const dir = f.split('/')[1]!;
    const meta = ok[`scenarios/${dir}/scenario.json`] as ScenarioMeta | undefined;
    const tables = [meta?.base, dir].flatMap((d) => (d === undefined ? [] : [ok[`scenarios/${d}/nations.json`] as z.infer<typeof NationsFile> | undefined]));
    const known = new Set(tables.flatMap((n) => n?.nations.map((x) => x.tag) ?? []));
    if (known.size === 0) errors.push(`${f}: no valid nations.json for its scenario`);
    if (t.end !== undefined && meta?.endDate !== t.end) errors.push(`${f}: end ${t.end ?? 'none'} is not its scenario's endDate ${meta?.endDate ?? 'none'}`);
    let last = '';
    t.events.forEach((e, i) => {
      const at = `${e.date} ${String(e.hour ?? 0).padStart(2, '0')}`;
      if (at < last) errors.push(`${f}: events[${i}]: ${e.date} is before the event above it`);
      last = at;
      if (meta && e.date < meta.startDate) errors.push(`${f}: events[${i}]: ${e.date} is before the scenario's start`);
      for (const x of timelineTags(e)) if (known.size > 0 && !known.has(x)) errors.push(`${f}: events[${i}]: unknown nation '${x}'`);
      if (t.end !== undefined && e.date > t.end) errors.push(`${f}: events[${i}]: ${e.date} is after the track's end`);
      // A regime's traits (R74d) exist and are compatible, as a nation's.
      if (e.kind === 'regime')
        e.traits?.forEach((x, j) => {
          const def = traits.get(x);
          if (!def) errors.push(`${f}: events[${i}].traits[${j}]: unknown trait '${x}'`);
          else for (const y of def.excludes) if (e.traits!.includes(y)) errors.push(`${f}: events[${i}].traits: '${x}' excludes '${y}'`);
        });
    });
    let lastMap = '';
    (t.maps ?? []).forEach((m, i) => {
      if (m.date <= lastMap) errors.push(`${f}: maps[${i}]: ${m.date} is not after the map above it`);
      lastMap = m.date;
      const named = [
        ...Object.values(m.byCountry ?? {}),
        ...Object.values(m.byProvince ?? {}),
        ...(m.regions ?? []).flatMap((r) => [r.owner, ...r.onlyFrom]),
        ...(m.occupied ?? []).flatMap((o) => [o.by, ...o.of]),
      ];
      for (const x of named) if (known.size > 0 && !known.has(x)) errors.push(`${f}: maps[${i}]: unknown nation '${x}'`);
    });
  }
  return errors;
}
