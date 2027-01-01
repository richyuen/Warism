/**
 * What a unit class looks like to the view: its sprite, how its fire is drawn, and what it
 * leaves where it is destroyed. The sim knows the classes and the view knows none of the unit
 * rules, so the worker translates with these: snapshot elements carry a `Frame`, fire records a
 * `Weapon`, ElementDestroyed events a `Wreck`.
 */
import type { UnitSymbol } from './protocol';

/**
 * How units are drawn (PLAN 7.174, ADR-777): as countryballs, a disc of the nation's flag with
 * eyes, or as the tinted sprites, markers and counters drawn until then. Countryballs are the
 * default (PLAN 7.174h, the user's decision); the e2e specs measure classic, pinned in
 * `playwright.config.ts` (`CLASSIC_PIN`).
 */
export const UNIT_LOOKS = ['balls', 'classic'] as const;
export type UnitLook = (typeof UNIT_LOOKS)[number];
export const DEFAULT_UNIT_LOOK: UnitLook = 'balls';

/** The look a stored value names, or the default for anything else (none stored, an unknown word). */
export function parseUnitLook(v: string | null | undefined): UnitLook {
  return (UNIT_LOOKS as readonly string[]).includes(v ?? '') ? (v as UnitLook) : DEFAULT_UNIT_LOOK;
}

/**
 * Frames of the unit sprite atlas (`render/units/atlas`), in its order. `tank`, `tankMedium` and
 * `tankHeavy` are hulls (PLAN 3.6a): the turret of each is a frame of its own (`turretOf`),
 * drawn over the hull as a second sprite, so that it can turn. No class has a turret's frame.
 * `tankSmall` is no class's either: it is what a hull is drawn as where a sprite is too small to
 * hold one (`smallFrameOf`, PLAN 3.6e3b). Since PLAN 4.7b each ship class has its frame (`ship` the
 * cruisers'), and `wake`, no class's, is the foam behind a ship under way.
 */
export const Frame = {
  infantry: 0,
  tank: 1,
  ship: 2,
  aircraft: 3,
  gun: 4,
  prone: 5,
  tankMedium: 6,
  tankHeavy: 7,
  halftrack: 8,
  turretLight: 9,
  turretMedium: 10,
  turretHeavy: 11,
  tankSmall: 12,
  // A ship of each class (PLAN 4.7b): `ship` is the cruiser's.
  battleship: 13,
  carrier: 14,
  submarine: 15,
  transport: 16,
  destroyer: 17,
  /** The foam behind a ship under way (PLAN 4.7b): no class's; drawn after the ships, untinted. */
  wake: 18,
  // The arms of 1848 (ROADMAP R524, ADR-1414), after them all: no class's, but a unit type's own (`UNIT_TYPE_LOOKS`). The
  // foot in shakos, in felt hats and in fur hats, cavalry, a field gun, and ships of sail and steam.
  shako: 19,
  feltHat: 20,
  furHat: 21,
  horse: 22,
  fieldGun: 23,
  lineShip: 24,
  frigate: 25,
  corvette: 26,
  steamer: 27,
  troopship: 28,
  /** The line foot of 1805 (ROADMAP R537). */
  bicorne: 29,
  // What some nations' foot wears in the place of either (ROADMAP R557, `Hat`): a helmet with a spike, one with a crest of wool, a fez, and the white felt cap of the Janissaries.
  spikedHelmet: 30,
  crestedHelmet: 31,
  fez: 32,
  feltCap: 33,
  /** An ironclad of the 1860s (ROADMAP R559). */
  ironclad: 34,
} as const;
export type Frame = (typeof Frame)[keyof typeof Frame];

/**
 * What a unit type may be drawn as, its `look` in its scenario's data, where that is not its class's frame (ROADMAP R524):
 * the class says how it fights, and a battalion of 1848 is `inf` as one of 1938 is.
 */
export const UNIT_TYPE_LOOKS = ['bicorne', 'shako', 'feltHat', 'furHat', 'horse', 'fieldGun', 'lineShip', 'frigate', 'corvette', 'steamer', 'troopship', 'spikedHelmet', 'crestedHelmet', 'fez', 'feltCap', 'ironclad'] as const;
export type UnitTypeLook = (typeof UNIT_TYPE_LOOKS)[number];

/** What a nation's regular foot may wear by its scenario's table (`hats.json`, ROADMAP R557). */
export const HATS = ['bicorne', 'shako', 'furHat', 'spikedHelmet', 'crestedHelmet', 'fez', 'feltCap'] as const satisfies readonly UnitTypeLook[];
export type Hat = (typeof HATS)[number];
/** A nation's hat: its regular foot wears it, and where `militia` its militia too, whose country never wore a felt hat with a feather. */
export interface Worn {
  hat: Hat;
  militia?: true;
}
/** The looks of the regular foot, line and light, as their types have them: whoever wears one of these wears his nation's hat where it has one. Insurgents are militia; mountaineers keep their own. */
const REGULAR: readonly (UnitTypeLook | undefined)[] = ['bicorne', 'shako'];
/** What a unit of a type's `look` is drawn as in the army of a nation whose foot wears `worn`. */
export const wornBy = (look: UnitTypeLook | undefined, worn: Worn | undefined): UnitTypeLook | undefined =>
  worn !== undefined && (REGULAR.includes(look) || (worn.militia === true && look === 'feltHat')) ? worn.hat : look;
/** The same as one number of a nation's row in a snapshot (`NationField.hat`): 0 for none, else the hat's place in `HATS` from 1, past them all where the militia wear it too. */
export const hatNumber = (worn: Worn | undefined): number => (worn ? HATS.indexOf(worn.hat) + 1 + (worn.militia ? HATS.length : 0) : 0);
/** And back (`hatNumber`). */
export const wornOf = (n: number): Worn | undefined => (n > 0 ? { hat: HATS[(n - 1) % HATS.length]!, ...(n > HATS.length ? { militia: true as const } : {}) } : undefined);

/** The frames of men on foot: seen from above a man each, and in contact in ranks at the front of their ground. */
const FOOT_FRAMES: readonly number[] = [Frame.infantry, Frame.shako, Frame.bicorne, Frame.feltHat, Frame.furHat, Frame.spikedHelmet, Frame.crestedHelmet, Frame.fez, Frame.feltCap];
/** Whether `frame` is that of men on foot. */
export const isFootFrame = (frame: number): boolean => FOOT_FRAMES.includes(frame);

/** The frames of the ships (PLAN 4.7b), an earlier time's with them (R524). */
export const SHIP_FRAMES: readonly number[] = [Frame.ship, Frame.battleship, Frame.carrier, Frame.submarine, Frame.transport, Frame.destroyer, Frame.lineShip, Frame.frigate, Frame.corvette, Frame.steamer, Frame.troopship, Frame.ironclad];

/** Whether `frame` is a ship's. */
export function isShipFrame(frame: number): boolean {
  return SHIP_FRAMES.includes(frame);
}

/** The frame of the turret that stands on the hull of `frame`, or -1 for what has none. */
export function turretOf(frame: number): number {
  if (frame === Frame.tank) return Frame.turretLight;
  if (frame === Frame.tankMedium) return Frame.turretMedium;
  if (frame === Frame.tankHeavy) return Frame.turretHeavy;
  return -1;
}

/** What `smallFrameOf` says of a frame that is not drawn at the least size. */
export const NOT_DRAWN_SMALL = -1;

/**
 * What `frame` is drawn as where a sprite is at its least size (PLAN 3.6e3b, ADR-165): a hull of
 * any weight is the tank's small mark, one solid shape made for 5 px; its turret is not drawn
 * there (NOT_DRAWN_SMALL); every other frame is itself.
 */
export function smallFrameOf(frame: number): number {
  if (turretOf(frame) >= 0) return Frame.tankSmall;
  if (frame === Frame.turretLight || frame === Frame.turretMedium || frame === Frame.turretHeavy) return NOT_DRAWN_SMALL;
  return frame;
}

/**
 * The frame an element is drawn with: its class's (`frameOf`, what the snapshot carries), but
 * infantry in contact is down and firing (PLAN 2.14c2). A battalion under fire looked like one
 * at rest: men standing in their grid. The men of 1848 fire standing, in their ranks (R524), but for those whose rifle loads at the breech (`lies`, R559): nobody loads a ramrod's lying down.
 */
export function shownFrame(frame: number, inContact: boolean, lies = false): number {
  return inContact && (frame === Frame.infantry || (lies && isFootFrame(frame))) ? Frame.prone : frame;
}

/** The frame of a unit of class `cls`, or its type's own `look` where its scenario gives it one (ROADMAP R524). */
export function frameOf(cls: string, look?: UnitTypeLook): Frame {
  if (look) return Frame[look];
  if (cls === 'armor_m') return Frame.tankMedium;
  if (cls === 'armor_h') return Frame.tankHeavy;
  if (cls.startsWith('armor')) return Frame.tank;
  // Infantry in half-tracks: a carrier, not a tank (PLAN 3.6a).
  if (cls === 'mech') return Frame.halftrack;
  if (cls === 'art' || cls === 'at' || cls === 'aa') return Frame.gun;
  // A ship of each class (PLAN 4.7b; until then one ship for the seven).
  if (cls === 'bb') return Frame.battleship;
  if (cls === 'cv') return Frame.carrier;
  if (cls === 'ss') return Frame.submarine;
  if (cls === 'tp') return Frame.transport;
  if (cls === 'dd') return Frame.destroyer;
  if (cls === 'cl' || cls === 'ca') return Frame.ship;
  if (['fighter', 'bomber_tac', 'bomber_str', 'cas', 'naval_bomber', 'transport_air'].includes(cls)) return Frame.aircraft;
  return Frame.infantry;
}

/**
 * How a volley is drawn (PLAN 2.4): rifles and machine guns, direct-fire guns, indirect fire;
 * since PLAN 4.7c a ship's guns (`naval`: a long arc, a splash) and a torpedo (its track on the
 * water).
 */
export const Weapon = { smallArms: 0, cannon: 1, shell: 2, naval: 3, torpedo: 4 } as const;
export type Weapon = (typeof Weapon)[keyof typeof Weapon];

export function weaponOf(cls: string): Weapon {
  if (cls === 'art') return Weapon.shell;
  // A ship's guns (PLAN 4.7c); its torpedoes are told by the fire record (`FireField.weapon` < 0).
  if (['dd', 'cl', 'ca', 'bb', 'cv', 'ss', 'tp'].includes(cls)) return Weapon.naval;
  if (cls === 'inf' || cls === 'mot' || cls === 'mech') return Weapon.smallArms;
  return Weapon.cannon;
}

/** What a destroyed element leaves where it stood (PLAN 2.4b): the fallen, a broken gun, a burnt-out vehicle; a ship going down (PLAN 4.7c). */
export const Wreck = { men: 0, gun: 1, vehicle: 2, ship: 3 } as const;
export type Wreck = (typeof Wreck)[keyof typeof Wreck];

export function wreckOf(cls: string): Wreck {
  if (cls === 'inf') return Wreck.men;
  if (['dd', 'cl', 'ca', 'bb', 'cv', 'ss', 'tp'].includes(cls)) return Wreck.ship;
  if (cls === 'art' || cls === 'at' || cls === 'aa') return Wreck.gun;
  return Wreck.vehicle;
}

/**
 * Marker symbol of a template (PLAN 2.1): by its dominant element type. Infantry in lorries and
 * infantry in half-tracks (PLAN 3.1c) are both the motorised symbol. A land hero (PLAN 7.184b3, a
 * `hero_` unit type: each is a super-heavy tank) is armour; a sea hero is a fleet's, as any.
 */
export function symbolOf(t: { id: string; elements: readonly { type: string; count: number }[] }): UnitSymbol {
  if (t.id.startsWith('garrison')) return 'garrison';
  if (t.id.startsWith('mountain')) return 'mountain';
  let tanks = 0;
  let motor = 0;
  let horse = 0;
  let all = 0;
  for (const e of t.elements) {
    all += e.count;
    if (e.type.startsWith('tank') || e.type.startsWith('hero_')) tanks += e.count;
    else if (e.type.endsWith('motorised') || e.type.endsWith('mechanised')) motor += e.count;
    else if (e.type.endsWith('cavalry')) horse += e.count;
  }
  if (tanks * 2 >= all) return 'armour';
  if (horse * 2 >= all) return 'cavalry';
  if ((tanks + motor) * 2 >= all) return 'motorised';
  return 'infantry';
}
