/**
 * The rules of the diorama's sea (ADR-1293): the game's own figures for its ships, read from its data
 * (`data/units/sea.json`, `data/units/air.json`, and the heroes that sail of `data/units/heroes.json`, ADR-1335), the constants of its sea battle (SPEC §6.2,
 * `src/sim/systems/navalCombat.ts`) restated by name (`src/app` may not import the sim; `dioramaSea.test.ts` holds
 * them equal), and the few of the diorama's own that put a battle of hours and tens of kilometres on a field.
 *
 * The ships of 1805 and 1848 (`data/units/sea1848.json`, ROADMAP R560) fight on the same field under rules of their own beside
 * these: a finer scale, guns at their sides alone, and a wind.
 */
import airJson from '../../../data/units/air.json' with { type: 'json' };
import heroesJson from '../../../data/units/heroes.json' with { type: 'json' };
import seaJson from '../../../data/units/sea.json' with { type: 'json' };
import sailJson from '../../../data/units/sea1848.json' with { type: 'json' };

// The sim's, by name.
/** What is left of a shot at armour its piercing does not beat. */
export const ARMOR_PEN = 0.5;
/** A ship's fire an hour per point of attack, in hit points. */
export const SEA_FIRE_SCALE = 2;
/** The most a side's destroyers take off the torpedoes run at its other ships: one destroyer a ship. */
export const SCREEN = 0.6;
/** A carrier's wings strike once in this many hours. */
export const CARRIER_CYCLE = 4;
/** An aircraft's fire on a ship per point of its hard attack. */
export const NAVAL_STRIKE_FIRE = 1;

// The diorama's own.
/** The sea fought on, km: east to west and north to south. A unit of the scene is a kilometre. */
export const SEA_W = 72;
export const SEA_D = 46;
/** A step is a minute: a ship sails its speed's kilometres in sixty of them. */
/** The guns do an hour's work of the game in this many minutes: a battle is a few minutes of the page, not the game's day. */
export const FIRE_HOUR = 20;
/** A salvo or a pattern of depth charges hits or misses whole: this often it hits, with that much more. */
export const HIT = 0.5;
/** Minutes between a ship's salvoes, by its class; between its patterns of depth charges; between its spreads of torpedoes. */
export const SALVO: Readonly<Record<ShipClass, number>> = { dd: 2, cl: 3, ca: 3, bb: 4, cv: 3, ss: 3, tp: 3 };
export const DEPTH_EVERY = 3;
export const TORPEDO_RELOAD = 20;
/** A torpedo's run, km a minute (some 70 km/h). */
export const TORPEDO_KM = 1.2;
/** The first strike of a carrier's wings is at this minute, the next every `CARRIER_CYCLE` × `FIRE_HOUR`; the aircraft are this long on their way. */
export const STRIKE_FIRST = 6;
export const STRIKE_FLIGHT = 3;
/** The two sides open no nearer than this and no farther, km, whatever the game's range (its carriers see for hundreds). */
export const OPEN_MIN = 14;
export const OPEN_MAX = 38;
/** A ship closes to this share of its weapon's reach. */
export const STAND_OFF = 0.85;
/** No two ships nearer than this, km. */
export const APART = 1.1;
/** A battle not over in this many minutes is given to the side with more of its ships' hit points left. */
export const LIMIT_MINUTES = 900;

// Of the time of sail (ROADMAP R560): the diorama's own, each.
/**
 * The field's units to a kilometre where the ships are of 1805 or 1848. In 1938 a unit is a kilometre; their guns reach three and
 * they make fifteen an hour, so at a quarter of a kilometre a unit the same field and the same clock hold their fight.
 */
export const SAIL_UNITS = 4;
/** Which way the wind blows, radians from east toward south: due south, straight across both sides' way, so that neither has the better of it. (The page's longest waves run 13° off it, `seaWaves.ts`: with those 13° the side in the east won the more.) */
export const WIND_TOWARD = Math.PI / 2;
/** What a ship under sail makes of her speed: all of it with the wind on her beam, this much straight before it, and this much into it, where she beats up to it from side to side (which is not drawn). One with steam has all of it on any course. */
export const BEFORE_WIND = 0.85;
export const INTO_WIND = 0.35;
/** A broadside bears on what is within so much of a ship's beam, radians (50°): never ahead of her, never astern. */
export const BEARS = 0.873;
/** A ship is raked by shot that runs along her, from within so much of her bow or her stern, radians (30°): it does this much more. */
export const RAKE_ARC = 0.524;
export const RAKE = 1.5;
/** Under sail a ship goes straight at her enemy to this share of her guns' reach; from there she turns her side to him, wholly at `SAIL_STAND_OFF` of it, and keeps that much way on. */
export const SAIL_TURN_AT = 0.92;
export const SAIL_STAND_OFF = 0.6;
export const LINE_PACE = 0.3;
/** Her line: so far from one ship to the next as it opens, no two nearer than that, and as many ships in it at the most. */
export const SAIL_GAP = 2.7;
export const SAIL_APART = 2.3;
export const SAIL_LINE = 14;

export type ShipClass = 'dd' | 'cl' | 'ca' | 'bb' | 'cv' | 'ss' | 'tp';
export const SHIP_CLASSES: readonly ShipClass[] = ['bb', 'cv', 'ca', 'cl', 'dd', 'ss', 'tp'];
/** The model of each class (`models/manifest.json`; made by `tools/diorama/build_assets.py`). */
export const SHIP_MODEL = { bb: 'battleship', cv: 'carrier', ca: 'cruiser-heavy', cl: 'cruiser-light', dd: 'destroyer', ss: 'submarine', tp: 'transport' } as const satisfies Record<ShipClass, string>;

/** A hero ship that has its own model (ADR-1338): the model, and how long it is drawn, km. */
export const HERO_SHIP_LOOK: Readonly<Record<string, { model: string; length: number }>> = {
  hero_bismarck: { model: 'hero-bismarck', length: 4.1 },
  hero_yamato: { model: 'hero-yamato', length: 4.3 },
  hero_iowa: { model: 'hero-iowa', length: 4.5 },
  hero_sovetsky_soyuz: { model: 'hero-sovetsky-soyuz', length: 4.3 },
  hero_hood: { model: 'hero-hood', length: 4.6 },
  hero_richelieu: { model: 'hero-richelieu', length: 4.2 },
  hero_roma: { model: 'hero-roma', length: 4.2 },
};

export interface ShipRule {
  id: string;
  cls: ShipClass;
  /** The model it is drawn as: its class's, or a hero's own (ADR-1338). */
  model: string;
  hard: number;
  armor: number;
  piercing: number;
  rangeKm: number;
  kmh: number;
  hp: number;
  torpedo: number;
  torpedoKm: number;
  asw: number;
  /** How long it is drawn, km: some ten times its length, to be seen. */
  length: number;
  /** How fast it turns, radians a minute. */
  turn: number;
  /** A ship of 1805 or 1848 (ROADMAP R560): her guns are at her sides, and the wind takes her unless she has steam. Her reach and her speed are in the field's units, four to the kilometre. None: a ship of 1938's. */
  sail?: { steam: boolean };
}

/** The ships of 1805 and 1848: the model of each, how long it is drawn in the field's units (some twelve times her length, to be seen), how fast she turns. */
const SAIL_LOOK: Readonly<Record<string, { model: string; length: number; turn: number; steam?: true }>> = {
  ship_of_the_line: { model: 'ship-of-the-line', length: 2.9, turn: 0.3 },
  frigate: { model: 'frigate', length: 2.5, turn: 0.42 },
  steam_frigate: { model: 'steam-frigate', length: 2.5, turn: 0.45, steam: true },
  ironclad: { model: 'ironclad', length: 3.3, turn: 0.35, steam: true },
  corvette: { model: 'corvette', length: 1.9, turn: 0.55 },
  troopship: { model: 'troopship', length: 2.1, turn: 0.35 },
};

const DRAWN: Readonly<Record<ShipClass, { length: number; turn: number }>> = {
  bb: { length: 3.3, turn: 0.35 },
  cv: { length: 3.5, turn: 0.35 },
  ca: { length: 2.7, turn: 0.45 },
  cl: { length: 2.3, turn: 0.55 },
  dd: { length: 1.7, turn: 0.8 },
  ss: { length: 1.5, turn: 0.6 },
  tp: { length: 2.1, turn: 0.4 },
};

interface SeaRow {
  id: string;
  class: string;
  stats: { hard: number; armor: number; piercing: number; range_km: number; speed_kmh: number; hpPerUnit: number; torpedo?: number; torpedo_km?: number; asw?: number };
}
/** The sea's ships, then the heroes that sail (ADR-1335): a hero ship is a ship of its class with its own figures. */
export const HERO_SHIP_IDS: readonly string[] = (heroesJson.types as unknown as (SeaRow & { domain: string })[]).filter((u) => u.domain === 'sea').map((u) => u.id);
const ROWS: readonly SeaRow[] = [...(seaJson.types as unknown as readonly SeaRow[]), ...(heroesJson.types as unknown as readonly SeaRow[]).filter((u) => HERO_SHIP_IDS.includes(u.id))];
export const SHIP_IDS: readonly string[] = ROWS.map((r) => r.id);
/** The ships of 1805 and 1848. */
const SAIL_ROWS: readonly SeaRow[] = (sailJson.types as unknown as readonly SeaRow[]).filter((u) => u.id in SAIL_LOOK);
export const SAIL_IDS: readonly string[] = SAIL_ROWS.map((r) => r.id);

const rules = new Map<string, ShipRule>();
export function shipRule(id: string): ShipRule {
  const had = rules.get(id);
  if (had) return had;
  const row = ROWS.find((u) => u.id === id) ?? SAIL_ROWS.find((u) => u.id === id);
  if (!row || !(row.class in DRAWN)) throw new Error(`no ship ${id} in data/units/sea.json, data/units/sea1848.json or among the heroes`);
  const cls = row.class as ShipClass;
  const s = row.stats;
  const sail = SAIL_LOOK[id];
  const unit = sail ? SAIL_UNITS : 1;
  const rule: ShipRule = {
    id, cls, hard: s.hard, armor: s.armor, piercing: s.piercing, rangeKm: s.range_km * unit, kmh: s.speed_kmh * unit, hp: s.hpPerUnit,
    torpedo: s.torpedo ?? 0, torpedoKm: s.torpedo_km ?? 0, asw: s.asw ?? 0, ...DRAWN[cls],
    model: HERO_SHIP_LOOK[id]?.model ?? SHIP_MODEL[cls], ...(HERO_SHIP_LOOK[id] ? { length: HERO_SHIP_LOOK[id].length } : {}),
    ...(sail ? { model: sail.model, length: sail.length, turn: sail.turn, sail: { steam: sail.steam === true } } : {}),
  };
  rules.set(id, rule);
  return rule;
}

/** An aircraft's fire on a ship: its hard attack, halved where the ship's armour beats its piercing (the sim's `shipEffectiveness`). */
export function strikeOn(aircraft: string, ship: ShipRule): number {
  const row = (airJson.types as unknown as { id: string; stats: { hard: number; piercing: number } }[]).find((u) => u.id === aircraft);
  if (!row) throw new Error(`no aircraft ${aircraft} in data/units/air.json`);
  return (ship.armor > row.stats.piercing ? row.stats.hard * ARMOR_PEN : row.stats.hard) * NAVAL_STRIKE_FIRE;
}
export const isAircraft = (id: string): boolean => (airJson.types as unknown as { id: string }[]).some((u) => u.id === id);
export const isShip = (id: string): boolean => ROWS.some((u) => u.id === id && u.class in DRAWN) || SAIL_IDS.includes(id);

/** The share of her speed a ship makes with her bow at `heading`: all of it, but under sail by the wind. */
export function windPace(r: ShipRule, heading: number): number {
  if (!r.sail || r.sail.steam) return 1;
  const before = Math.cos(heading - WIND_TOWARD);
  if (before >= 0) return 1 - (1 - BEFORE_WIND) * before * before;
  // From some 70° off the wind's eye to 45° she makes less and less, and no more than `INTO_WIND` nearer it.
  return 1 - (1 - INTO_WIND) * Math.min(1, Math.max(0, (-before - 0.3) / 0.4));
}
/** Whether a ship fires to her sides alone. */
export const broadside = (r: ShipRule): boolean => r.sail !== undefined && r.hard > 0;

/** A gun's hit points an hour of the game on a ship: the sim's volley. */
export const gunOn = (us: ShipRule, ut: ShipRule): number => us.hard * (ut.armor > us.piercing ? ARMOR_PEN : 1) * SEA_FIRE_SCALE;
/** What of a side's torpedoes reaches its ships that are no destroyers: less by its destroyers, one a ship at the most. */
export const screenOf = (destroyers: number, others: number): number => (others === 0 ? 1 : 1 - SCREEN * Math.min(1, destroyers / others));
