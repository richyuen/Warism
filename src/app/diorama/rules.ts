/**
 * The diorama's rules (ADR-1265, ADR-1266): the game's own figures, read from its data (`data/units/land.json`,
 * `data/terrain.json`, `data/combat.json`), and the few of the diorama's own that put a battle of SPEC §5.2 on
 * a field of open country sixty across and forty deep (`land.ts`), where a rifle reaches two and a ball is
 * some two thirds across. `src/app` may not import the sim (SPEC §2.1), so the sim's constants are restated
 * here by name.
 *
 * And the arms of 1805 and 1848 (ROADMAP R560, `data/units/land1848.json`): foot that fires in volleys at eighty paces, horse that
 * closes to the sabre's length, field guns. They are of one time and those of 1938 of another: no battle has both. Of the game's rules
 * for a battle of that time (SPEC §7.8, `warfare.json`: `battles`) the field has the weight of its fire and how soon a formation
 * breaks: a regiment is off the field with nine in ten of its men on their feet.
 */
import combatJson from '../../../data/combat.json' with { type: 'json' };
import terrainJson from '../../../data/terrain.json' with { type: 'json' };
import landJson from '../../../data/units/land.json' with { type: 'json' };
import powderJson from '../../../data/units/land1848.json' with { type: 'json' };
import airJson from '../../../data/units/air.json' with { type: 'json' };
import heroesJson from '../../../data/units/heroes.json' with { type: 'json' };
import { wornBy, type UnitTypeLook, type Worn } from '../../shared/unitLooks';

// The sim's (`src/sim/systems/combat.ts`, `retreat.ts`), by name.
/** A volley's damage per point of attack. */
export const FIRE_SCALE = 0.1;
/** What is left of a shot at armour its piercing does not beat. */
export const ARMOR_PEN = 0.5;
/** Hours an element keeps its target. */
export const COOLDOWN = 4;
/** The share of its fire a formation with no org keeps. */
export const ORG_FIRE = 0.25;
/** A march out of contact goes at this share of its speed. */
export const WITHDRAW_SPEED = 0.5;
/** Elements within this far of an enemy are in contact (the sim's, in cells). */
export const CONTACT_CELLS = 1.5;
export const COMBINED_ARMS = combatJson.combinedArms.bonus;
export const UNSCREENED = combatJson.screen.taken;
export const SUPPRESSED = combatJson.gunsOnGuns.fire;
export const IN_THE_OPEN = combatJson.open.fire;
/** A formation loses org 1 ÷ this × the share of its men lost in an hour, and retreats under `RETREAT_ORG`. */
export const LOSS_TO_BREAK = combatJson.retreat.lossToBreak;
export const RETREAT_ORG = combatJson.retreat.below;

// The diorama's own: what puts the sim's hours and kilometres on a small field.
/** The time of powder's (`battles` of `data/scenarios/1848/warfare.json` and 1805's, tested equal): its fire is this many times a skirmish's, and a formation loses org 1 ÷ this × the share of its men lost. */
export const POWDER_FIRE = 1.5;
export const POWDER_LOSS_TO_BREAK = 0.1;
/**
 * A ball of powder has no order left with a tenth of its men down, one of 1938 with three: by the game's own fire a battle was over half a minute of the page after its first
 * volley, before a wing could be moved (ADR-1482). On this field a volley of powder does this share of its harm: the battle lasts about as long as one of 1938 and costs what it
 * cost. Not in a pursuit: the beaten are off the field as soon as before.
 */
export const POWDER_PACE = 0.2;

/** A battle group stands twice as long as a formation of the map: a ball out counts lost with all its men (`battle.ts`). */
export const GROUP_LOSS_TO_BREAK = LOSS_TO_BREAK * 2;
/** An element fires one volley in this many hours, with that many hours' damage: a ball fires every two seconds. */
export const VOLLEY_HOURS = 3;
/** A weapon's reach on the field: one more than its kilometres, between these (a rifle two, a gun a third of the field). */
export const RANGE_MIN = 2;
export const RANGE_MAX = 6.5;
/**
 * The arms of powder are drawn out threefold, or a musket would reach as far as a rifle and a gun hardly farther than either: three more
 * a kilometre. A line fires at 1.9, light foot at 2.2, a battery at 5.5; horse has to close to a sabre's length (1.3).
 */
export const POWDER_RANGE_PER_KM = 3;
export const POWDER_RANGE_MIN = 1.3;
/** The field's units an hour on plain ground at 4 km/h; faster units by the square root of their speed (a tank twice a rifleman). */
export const SPEED_AT_4_KMH = 0.6;
/** Hours an element takes to make ready after a march before it fires: a gun longer. */
export const READY_HOURS = 0.75;
export const READY_HOURS_GUN = 2;
/** Hours a shot is in the air: a shell's arc, a bullet's blink. */
export const FLIGHT_HOURS = 0.2;
export const FLIGHT_HOURS_GUN = 1;

/** A ball's footprint on the field, by its model: half the room it takes. Two do not stand within the sum of theirs. */
export const FOOTPRINT = { infantry: 0.36, grenadier: 0.36, armour: 0.52, artillery: 0.46, flak: 0.46, foot: 0.36, horse: 0.46, fieldGun: 0.46 } as const;
/** The models of the time of powder, by a unit's `look` in the game's data or its nation's hat (ROADMAP R557); 1805's line wears the bicorne (`src/sim/scenario1805.ts`). */
export const POWDER_LOOK: Readonly<Partial<Record<UnitTypeLook, string>>> = {
  shako: 'line-foot', bicorne: 'line-foot-bicorne', spikedHelmet: 'line-foot-spiked', crestedHelmet: 'line-foot-crested', fez: 'line-foot-fez', feltCap: 'line-foot-cap',
  feltHat: 'militia', furHat: 'mountaineer', horse: 'cavalry', fieldGun: 'field-gun',
};
export const BICORNES_1805: readonly string[] = ['line_infantry', 'conscript_infantry'];
/** A hero that has its own model (ADR-1336): the model, and half the room its hull takes. */
export const HERO_LOOK: Readonly<Record<string, string>> = {
  hero_maus: 'hero-maus', hero_o_i: 'hero-o-i', hero_t28: 'hero-t28', hero_t42: 'hero-t42', hero_tog2: 'hero-tog2', hero_char2c: 'hero-char2c', hero_p100: 'hero-p100',
};
export const HERO_FOOTPRINT = 0.78;

// The diorama's own, of an attack on a town held (ADR-1269).
/** Fire from higher ground: so much more a unit of height (and less from lower), between these; and so much farther, up to this. */
export const HEIGHT_FIRE = 0.25;
export const HEIGHT_FIRE_MIN = 0.85;
export const HEIGHT_FIRE_MAX = 1.3;
export const HEIGHT_REACH = 0.6;
export const HEIGHT_REACH_MAX = 1.5;
/** The game's: a formation's fire is 0.5 + 0.5 × its supply. An attacker's supply falls by this from its own line to the town it is after. */
export const SUPPLY_FIRE = 0.5;
export const ATTACK_SUPPLY_LOSS = 0.6;
/** A town is held from within this of its flag, and lost (and the battle with it) after so many hours of the attacker there and no defender (ADR-1270). */
export const TOWN_REACH = 3;
export const TOWN_HOURS = 6;
/** By night no one fires farther than this, whatever the weather (ADR-1271); and the hours of the day that are night. */
export const NIGHT_SIGHT = 4;
export const isNight = (hourOfDay: number): boolean => hourOfDay < 5 || hourOfDay >= 21;

/** An AI's attack on a town in which no one has fired for this many hours has stalled: it falls back (ADR-1270). */
export const STALL_HOURS = 120;
/**
 * And a battle between AIs that is not over by this hour is ended (ten minutes of the clock): an AI come for a town
 * has not carried it and falls back; of two AIs met, the one with the smaller share of its men left.
 */
export const LIMIT_HOURS = 900;
/** A town's holder has prepared its ground: its balls standing still within this of the town take fire divided by this, while it holds it. */
export const WORKS_REACH = 7;
export const WORKS = 1.35;
/** The defender's reserve can be called from this hour. */
export const RESERVE_HOURS = 12;

// The diorama's own, of the weather (ADR-1270): the game has none yet.
export const WEATHERS = ['clear', 'fog', 'rain', 'heat', 'snow'] as const;
export type Weather = (typeof WEATHERS)[number];
export interface WeatherRule {
  /** No weapon reaches farther than this: what cannot be seen is not fired at. */
  sight: number;
  /** A march's pace, by how the unit moves. */
  pace: Readonly<Record<'foot' | 'motor' | 'tracked', number>>;
  /** A volley's weight, by the shooter's arm (1 where it names none). */
  fire: Readonly<Partial<Record<'infantry' | 'artillery' | 'armour' | 'at' | 'none', number>>>;
  /** A musket's, where it is not that of foot in 1938: in the rain one in three misses fire. */
  musket?: number;
}
/**
 * Fog blinds the guns and whatever else reaches far; rain is mud under wheels and tracks, and shells that bury
 * themselves in it; heat wears down those who march and fight on foot; snow slows every march and shortens the view.
 */
export const WEATHER: Readonly<Record<Weather, WeatherRule>> = {
  clear: { sight: Infinity, pace: { foot: 1, motor: 1, tracked: 1 }, fire: {} },
  fog: { sight: 3, pace: { foot: 1, motor: 1, tracked: 1 }, fire: {} },
  rain: { sight: Infinity, pace: { foot: 0.9, motor: 0.6, tracked: 0.7 }, fire: { artillery: 0.85 }, musket: 0.65 },
  heat: { sight: Infinity, pace: { foot: 0.8, motor: 1, tracked: 1 }, fire: { infantry: 0.9, at: 0.9 } },
  snow: { sight: 4.5, pace: { foot: 0.75, motor: 0.6, tracked: 0.85 }, fire: {} },
};

/**
 * The ground's kinds, in the code order of a map's sidecar (`tools/diorama/build_assets.py`, KINDS): the game's
 * terrain classes, and one of the diorama's own, `solid`: a wall, a rock, the mill. Nothing enters it.
 */
/** A season's weather as a climate has it: no snow, fog or rain in the dry, no heat or rain in the cold (ADR-1274). */
export const inClimate = (w: Weather, climate: 'temperate' | 'dry' | 'cold'): Weather =>
  climate === 'dry' ? (w === 'snow' ? 'heat' : w === 'fog' || w === 'rain' ? 'clear' : w) : climate === 'cold' ? (w === 'heat' ? 'clear' : w === 'rain' ? 'snow' : w) : w;

/**
 * The air (ADR-1277). The game's own figures (`src/sim/systems/airCombat.ts`, tested equal): target units an hour
 * of an aircraft per point of its attack, the share of that on a formation out of contact, a ground element's
 * fire at aircraft per point of its `aa`, the share of its aircraft a wing loses before it turns home.
 */
export const STRIKE_FIRE = 0.2;
export const DISPERSED_STRIKE = 0.25;
export const AA_FIRE = 0.2;
export const BREAK_OFF = 0.25;
/**
 * Wings against wings (ADR-1278), the game's: the share of an aircraft's air attack (`aa`) that is hit points on a
 * target of defence 1 in an hour; what holding the air adds to a strike's bombs or takes from them,
 * x (1 + this x (2s - 1)), s the side's share of the air power over the field.
 */
export const AIR_FIRE = 0.05;
export const AIR_STRIKE = 0.25;
/** The diorama's own: the hours two sides' wings fight each time they come over together (the game's fight hour by hour while both are in the air). */
export const AIR_FIGHT_HOURS = 4;
/**
 * The diorama's own: a side's wings come over every so many hours from the first (the game's turnaround and the
 * way out and back, as one figure), bomb the balls this near where they aim, are fired on by the balls this near
 * it, and a ball struck k times since midnight takes 1 / (1 + k) of the next (the game's rule for a formation).
 */
export const STRIKE_FIRST = 8;
export const STRIKE_EVERY = 8;
export const STRIKE_RADIUS = 2.5;
export const AA_REACH = 6;
/**
 * The diorama's own, and not the game's: bombs aimed under fire fall wide. A strike's fire is 1 / (1 + the
 * ground's fire at it / this): the fire of two anti-aircraft elements halves it. By the game's figures alone the
 * guns take two or three aircraft of thirty in a battle and change nothing on the ground.
 */
export const FLAK_BLUNT = 12;

/** An aircraft of the game's data, as far as a strike reads it. */
export interface AirRule {
  id: string;
  size: number;
  soft: number;
  hard: number;
  piercing: number;
  defense: number;
  hpPerUnit: number;
  /** Its fire at aircraft; and whether it is a fighter: it flies cover and does not bomb (the game gives a wing a mission; here its kind is its mission). */
  aa: number;
  fighter: boolean;
}
export function airRule(id: string): AirRule {
  const row = (airJson.types as unknown as { id: string; class: string; elementSize: number; stats: { soft: number; hard: number; piercing: number; defense: number; hpPerUnit: number; aa: number } }[]).find((u) => u.id === id);
  if (!row) throw new Error(`no aircraft ${id} in data/units/air.json`);
  return { id, size: row.elementSize, soft: row.stats.soft, hard: row.stats.hard, piercing: row.stats.piercing, defense: row.stats.defense, hpPerUnit: row.stats.hpPerUnit, aa: row.stats.aa, fighter: row.class === 'fighter' };
}

/** A landing is ashore at half its org (the game's `LANDING_ORG`), and has all of it after this many hours on land (ADR-1275). */
export const LANDING_ORG = 0.5;
export const LANDING_HOURS = 72;
export const TERRAIN_IDS = ['plains', 'grassland', 'forest', 'hills', 'mountains', 'marsh', 'urban', 'water', 'crossing', 'solid', 'desert', 'tundra'] as const;
export type TerrainId = (typeof TERRAIN_IDS)[number];
export const Terrain = { plains: 0, grassland: 1, forest: 2, hills: 3, mountains: 4, marsh: 5, urban: 6, water: 7, crossing: 8, solid: 9, desert: 10, tundra: 11 } as const;

export type Mobility = 'foot' | 'motor' | 'tracked';
export type Arm = 'infantry' | 'artillery' | 'armour' | 'at' | 'none';
/** Which of the diorama's balls stands for a unit. */
export type BallModel = 'infantry' | 'grenadier' | 'armour' | 'artillery' | 'flak' | 'foot' | 'horse' | 'fieldGun';

export interface TerrainRule {
  id: TerrainId;
  nameKey: string;
  /** What a target standing still on it divides the fire it takes by. */
  defense: number;
  /** By shooter class: what its fire at a target on this ground is multiplied by (1 where the class has none). */
  attack: Readonly<Record<string, number>>;
  /** Cost of entering, by mobility; null where it cannot. */
  moveCost: Readonly<Record<Mobility, number | null>>;
}

export interface UnitRule {
  id: string;
  nameKey: string;
  cls: string;
  arm: Arm;
  model: BallModel;
  /** The model it is drawn as: its kind's, or a hero's own (ADR-1336). */
  look: string;
  mobility: Mobility;
  /** Men, guns or tanks in an element, and men to each. */
  size: number;
  menPerUnit: number;
  soft: number;
  hard: number;
  armor: number;
  piercing: number;
  hpPerUnit: number;
  /** Its fire at aircraft overhead (the game's `aa`): a rifle's is 0.5, an anti-aircraft gun's 30. */
  aa: number;
  /** Its reach on the field, and the field's units it makes an hour on ground of cost 1. */
  range: number;
  speed: number;
  /** Its footprint: half the room it takes on the field. */
  radius: number;
  /** A gun: it fires in an arc, and takes longer to make ready. */
  gun: boolean;
  /** Of 1805 or 1848: it fires black powder, or rides with the sabre. */
  powder: boolean;
  /** It is fast and at home in the open: tanks, and horse. */
  rides: boolean;
  /** The share of its men at whose loss its org would be gone: under `RETREAT_ORG` of it it is out. */
  breaks: number;
  /** Its own figures for the ground, by terrain code: its fire at a target there, the fire it takes there, its speed there. */
  terrainAtk: readonly number[];
  terrainDef: readonly number[];
  terrainSpeed: readonly number[];
}

interface TerrainRow {
  id: string;
  nameKey: string;
  defense: number;
  attack: Record<string, number>;
  moveCost: Record<Mobility, number | null>;
}
interface UnitRow {
  id: string;
  nameKey: string;
  class: string;
  elementSize: number;
  mobility: Mobility;
  stats: { soft: number; hard: number; armor: number; piercing: number; aa: number; range_km: number; speed_kmh: number; hpPerUnit: number };
  cost: { manpower: number };
  terrainMods: Record<string, { atk: number; def: number; speed: number }>;
  look?: UnitTypeLook;
}

export const TERRAIN: readonly TerrainRule[] = TERRAIN_IDS.map((id) => {
  if (id === 'solid') return { id, nameKey: '', defense: 1, attack: {}, moveCost: { foot: null, motor: null, tracked: null } };
  const row = (terrainJson.terrain as unknown as TerrainRow[]).find((t) => t.id === id);
  if (!row) throw new Error(`no terrain ${id} in data/terrain.json`);
  return { id, nameKey: row.nameKey, defense: row.defense, attack: row.attack, moveCost: row.moveCost };
});

const ARMS = combatJson.combinedArms.arms;
const armOf = (cls: string): Arm =>
  ARMS.infantry.includes(cls) ? 'infantry' : ARMS.artillery.includes(cls) ? 'artillery' : ARMS.armour.includes(cls) ? 'armour' : combatJson.gunsOnGuns.shooter.includes(cls) ? 'at' : 'none';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The land units of 1805 and 1848: other names than 1938's, every one. */
const POWDER = powderJson.types as unknown as readonly UnitRow[];
export const POWDER_UNITS: readonly string[] = POWDER.map((u) => u.id);

/** The model the unit `id` of that time is drawn as, in the world `world` and the army of a nation whose foot wears `worn`, as it is on the game's map. */
export function powderLook(id: string, world?: '1805' | '1848', worn?: Worn): string {
  const own = world === '1805' && BICORNES_1805.includes(id) ? 'bicorne' : POWDER.find((u) => u.id === id)?.look;
  return POWDER_LOOK[wornBy(own, worn) ?? 'shako'] ?? POWDER_LOOK.shako!;
}

/** The rule of the land unit `id` of the game's data. */
export function unitRule(id: string): UnitRule {
  // The land's units, and the heroes that fight on land (ADR-1279): one great tank is a tank ball of one.
  const old = POWDER.find((u) => u.id === id);
  const row = (landJson.types as unknown as UnitRow[]).find((u) => u.id === id) ?? (heroesJson.types as unknown as (UnitRow & { domain: string })[]).find((u) => u.id === id && u.domain === 'land') ?? old;
  if (!row) throw new Error(`no unit ${id} in data/units/land.json`);
  const arm = armOf(row.class);
  // The game's anti-tank troops are the diorama's grenadiers: on foot among the rifles, with grenades and an anti-tank rifle.
  const gun = arm === 'artillery';
  // The game's anti-aircraft guns (class aa, of no arm of the three) have a ball of their own (ADR-1277).
  const model: BallModel = old ? (gun ? 'fieldGun' : old.look === 'horse' ? 'horse' : 'foot') : arm === 'armour' ? 'armour' : gun ? 'artillery' : arm === 'at' ? 'grenadier' : row.class === 'aa' ? 'flak' : 'infantry';
  const mod = (k: 'atk' | 'def' | 'speed'): number[] => TERRAIN_IDS.map((t) => row.terrainMods[t]?.[k] ?? 1);
  return {
    id,
    nameKey: row.nameKey,
    cls: row.class,
    arm,
    model,
    look: HERO_LOOK[id] ?? (old ? powderLook(id) : model),
    mobility: row.mobility,
    size: row.elementSize,
    menPerUnit: row.cost.manpower / row.elementSize,
    soft: row.stats.soft,
    hard: row.stats.hard,
    armor: row.stats.armor,
    piercing: row.stats.piercing,
    hpPerUnit: row.stats.hpPerUnit,
    aa: row.stats.aa,
    range: old ? clamp(1 + POWDER_RANGE_PER_KM * row.stats.range_km, POWDER_RANGE_MIN, RANGE_MAX) : clamp(1 + row.stats.range_km, RANGE_MIN, RANGE_MAX),
    speed: SPEED_AT_4_KMH * Math.sqrt(row.stats.speed_kmh / 4),
    radius: id in HERO_LOOK ? HERO_FOOTPRINT : FOOTPRINT[model],
    gun,
    powder: old !== undefined,
    rides: arm === 'armour' || model === 'horse',
    breaks: old ? POWDER_LOSS_TO_BREAK : LOSS_TO_BREAK,
    terrainAtk: mod('atk'),
    terrainDef: mod('def'),
    terrainSpeed: mod('speed'),
  };
}

/** Attack value of a shooter type against a target type (SPEC §5.2): hard at armour, halved where it does not pierce. */
export function effectiveness(us: Pick<UnitRule, 'soft' | 'hard' | 'piercing'>, ut: UnitRule): number {
  const base = ut.armor > 0 ? us.hard : us.soft;
  return ut.armor > us.piercing ? base * ARMOR_PEN : base;
}

/**
 * The terrain's attack figure for a shooter's class and unit, at a target on `terrain`. The diorama's own: a
 * ford is the game's crossing for the march alone. The game's figures for it are those of a river's far bank
 * held against a crossing, and a ball here stands in the water: no cover to it, and none taken from the fire at it.
 */
export function terrainAttack(us: UnitRule, terrain: number): number {
  if (terrain === Terrain.crossing) return 1;
  return (TERRAIN[terrain]!.attack[us.cls] ?? 1) * us.terrainAtk[terrain]!;
}

/** What a target standing still on `terrain` divides the fire it takes by (in a ford, 1: see `terrainAttack`). */
export function terrainDefense(ut: UnitRule, terrain: number): number {
  if (terrain === Terrain.crossing) return 1;
  return TERRAIN[terrain]!.defense * ut.terrainDef[terrain]!;
}

/** Hours to cross one unit of ground of `terrain`; Infinity where the unit cannot enter it. */
export function enterHours(u: UnitRule, terrain: number): number {
  const cost = TERRAIN[terrain]!.moveCost[u.mobility];
  return cost === null ? Infinity : cost / (u.speed * u.terrainSpeed[terrain]!);
}

const CLOSE: readonly string[] = combatJson.screen.terrain;
const OPEN: readonly string[] = combatJson.open.terrain;
/** Close ground (forest, urban): armour there with no infantry of its side takes more. Open ground: armour fires more at the unarmoured. */
export const isClose = (terrain: number): boolean => CLOSE.includes(TERRAIN_IDS[terrain]!);
export const isOpen = (terrain: number): boolean => OPEN.includes(TERRAIN_IDS[terrain]!);

export type Group = readonly { unit: string; count: number }[];

/** A battle group: what each side fields, by unit of the game's data (half a rifle division, with its tanks). */
export const BATTLE_GROUP: Group = [
  { unit: 'infantry', count: 8 },
  { unit: 'anti_tank', count: 2 },
  { unit: 'tank_light', count: 3 },
  { unit: 'artillery', count: 3 },
];
/**
 * What comes against a town held, by the kind of country: more where a river is to be crossed under fire than
 * where the way in is over a ridge that looks down on the town. Sized so that the two AIs, one holding, win about
 * as often as each other (ADR-1269).
 */
export const ATTACK_GROUPS: Readonly<Record<string, Group>> = {
  meadow: [
    { unit: 'infantry', count: 17 },
    { unit: 'anti_tank', count: 3 },
    { unit: 'tank_light', count: 8 },
    { unit: 'artillery', count: 6 },
  ],
  ridge: [
    { unit: 'infantry', count: 13 },
    { unit: 'anti_tank', count: 3 },
    { unit: 'tank_light', count: 6 },
    { unit: 'artillery', count: 3 },
  ],
  forest: [
    { unit: 'infantry', count: 12 },
    { unit: 'anti_tank', count: 3 },
    { unit: 'tank_light', count: 6 },
    { unit: 'artillery', count: 3 },
  ],
  pass: [
    { unit: 'infantry', count: 17 },
    { unit: 'anti_tank', count: 3 },
    { unit: 'tank_light', count: 8 },
    { unit: 'artillery', count: 5 },
  ],
  city: [
    { unit: 'infantry', count: 13 },
    { unit: 'anti_tank', count: 3 },
    { unit: 'tank_light', count: 6 },
    { unit: 'artillery', count: 3 },
  ],
  desert: [
    { unit: 'infantry', count: 15 },
    { unit: 'anti_tank', count: 3 },
    { unit: 'tank_light', count: 7 },
    { unit: 'artillery', count: 4 },
  ],
  tundra: [
    { unit: 'infantry', count: 14 },
    { unit: 'anti_tank', count: 3 },
    { unit: 'tank_light', count: 7 },
    { unit: 'artillery', count: 4 },
  ],
  marsh: [
    { unit: 'infantry', count: 14 },
    { unit: 'anti_tank', count: 3 },
    { unit: 'tank_light', count: 7 },
    { unit: 'artillery', count: 4 },
  ],
  coast: [
    { unit: 'infantry', count: 14 },
    { unit: 'anti_tank', count: 3 },
    { unit: 'tank_light', count: 7 },
    { unit: 'artillery', count: 4 },
  ],
};
/** What a defender can call up. */
export const RESERVE_GROUP: Group = [
  { unit: 'infantry', count: 3 },
  { unit: 'anti_tank', count: 1 },
  { unit: 'tank_light', count: 1 },
];
/** The units God Mode sets down. */
export const UNITS = ['infantry', 'anti_tank', 'tank_light', 'artillery', 'anti_air'] as const;
/** The heroes that fight on land (ADR-1279), by their unit's name. */
export const HERO_UNITS: readonly string[] = (heroesJson.types as unknown as { id: string; domain: string }[]).filter((u) => u.domain === 'land').map((u) => u.id);
