/**
 * Arms a scenario's time has not got (ROADMAP R522, ADR-1412): the world of 1848 knows no aircraft, armour, submarines or
 * nuclear weapons, and its page has no panel, key or map view of them. Set once, as a game's page starts, from its
 * scenario's file (`without`).
 */
export const ARMS = ['air', 'armour', 'submarines', 'nuclear'] as const;
export type Arm = (typeof ARMS)[number];
/** The arms that units are of: the bomb is a rule of the world (`nukesEnabled`), not a unit. */
export const UNIT_ARMS = ['air', 'armour', 'submarines'] as const;
export type UnitArm = (typeof UNIT_ARMS)[number];

/** What on the page is an arm's, by its id: map views, measures of the statistics, the AI assist's boxes, God Mode's and the editor's tools, a row of a formation's panel. */
const OF_ARM: ReadonlyMap<string, Arm> = new Map([
  ['airControl', 'air'],
  ['aircraft', 'air'],
  ['airLost', 'air'],
  ['air', 'air'],
  ['wing', 'air'],
  // Who has no tanks has no motors to burn it.
  ['fuel', 'armour'],
  ['fallout', 'nuclear'],
  ['warheads', 'nuclear'],
  ['nukeDead', 'nuclear'],
  ['nukes', 'nuclear'],
  ['nuke', 'nuclear'],
]);

let missing: readonly Arm[] = [];

export function setWithout(arms: readonly Arm[]): void {
  missing = arms;
}

/** Whether the game's scenario has the arm. */
export const hasArm = (a: Arm): boolean => !missing.includes(a);

/** Whether the page shows the thing of this id (`OF_ARM`) in the game's scenario: all it shows, but what is of an arm it lacks. */
export function ofItsTime(id: string): boolean {
  const a = OF_ARM.get(id);
  return a === undefined || hasArm(a);
}

/** Whether it lacks any: the page's words are then those that name none (`<key>.without`). */
export const lacksArms = (): boolean => missing.length > 0;
