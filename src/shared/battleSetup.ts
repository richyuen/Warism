/**
 * A battle of the diorama's set up from the game's main menu (ADR-1282): what the menu offers, and the address of
 * the diorama's page that fights it. The ids are the diorama's and the game's data's own (`tests/unit/
 * battleSetup.test.ts` holds each to what the diorama takes): nations by tag, fields by the diorama's kinds of
 * country, forces and aircraft as lines of the game's templates (`forces.ts`).
 *
 * A battle is of one of three times (ROADMAP R560), as the worlds beside it are: each has its nations and its formations, and only
 * 1938 has aircraft and a sea to fight on.
 */
/** The latest first, as the cards about it are. */
export const SETUP_TIMES = ['1938', '1848', '1805'] as const;
export type SetupTime = (typeof SETUP_TIMES)[number];
export const SETUP_NATIONS = ['FRA', 'GER', 'ENG', 'SOV', 'USA', 'ITA', 'JAP', 'POL', 'CHI', 'TUR', 'BRA', 'CAN', 'AST', 'SWE', 'FIN', 'BEL', 'ROM', 'HUN', 'YUG', 'GRE'] as const;
/** Who may fight in each time: the powers first. */
export const SETUP_NATIONS_OF: Readonly<Record<SetupTime, readonly string[]>> = {
  '1938': SETUP_NATIONS,
  '1848': ['FRA', 'HAB', 'PRE', 'RUE', 'ENG', 'SRD', 'OTT', 'DEN', 'ESP', 'BAV', 'NAP', 'SAX', 'NED', 'BEL', 'SVE', 'SWI', 'HEL', 'PTG'],
  '1805': ['FRA', 'HAB', 'RUE', 'ENG', 'PRE', 'ESP', 'OTT', 'BAV', 'SVE', 'SAX', 'NAP', 'PTG', 'DEN', 'BAT', 'SWI'],
};
export const SETUP_FIELDS = ['meadow', 'ridge', 'forest', 'pass', 'city', 'desert', 'tundra', 'marsh', 'coast'] as const;
/** The ground offered: the land's fields, and the open sea (ROADMAP R449): the diorama's sea battle, whose fleets, hour and weather are its own. */
export const SETUP_GROUNDS = [...SETUP_FIELDS, 'sea'] as const;
export const SETUP_KINDS = ['meeting', 'defend', 'attack'] as const;
/** '': by the day and the seed. */
export const SETUP_WEATHERS = ['', 'clear', 'fog', 'rain', 'heat', 'snow'] as const;
/** Each side's formations (the same for both, so the fight is the player's to win), by the game's land templates; '': the diorama's own group. */
export const SETUP_FORCES = {
  group: '',
  infantry: 'infantry_div*2',
  combined: 'infantry_div*2+panzer_div',
  armour: 'panzer_div*2+motorised_div',
  corps: 'infantry_div*4+panzer_div+motorised_div',
} as const;
/** Those of 1805 and 1848, by the templates that both have. */
export const SETUP_FORCES_OLD = {
  brigades: 'line_brigade*2+horse_brigade',
  divisions: 'line_division*2+horse_brigade',
  light: 'line_division+light_brigade*2+horse_brigade',
  army: 'line_division*4+light_brigade+horse_brigade*2',
} as const;
type Force = keyof typeof SETUP_FORCES | keyof typeof SETUP_FORCES_OLD;
export const setupForces = (time: SetupTime): readonly Force[] => Object.keys(time === '1938' ? SETUP_FORCES : SETUP_FORCES_OLD) as Force[];
/** The grounds of a time: before 1938 the land's alone. */
export const setupGrounds = (time: SetupTime): readonly BattleSetup['field'][] => (time === '1938' ? SETUP_GROUNDS : SETUP_FIELDS);
/** The wings over it, the player's then the enemy's, by the game's air templates. */
export const SETUP_AIR = {
  none: ['', ''],
  yours: ['close_support_group+fighter_group', ''],
  theirs: ['', 'close_support_group+fighter_group'],
  both: ['close_support_group+fighter_group', 'close_support_group+fighter_group'],
} as const;

export interface BattleSetup {
  time: SetupTime;
  west: string;
  east: string;
  field: (typeof SETUP_GROUNDS)[number];
  kind: (typeof SETUP_KINDS)[number];
  weather: (typeof SETUP_WEATHERS)[number];
  forces: Force;
  air: keyof typeof SETUP_AIR;
}

export const SETUP_DEFAULT: BattleSetup = { time: '1938', west: 'FRA', east: 'GER', field: 'meadow', kind: 'meeting', weather: '', forces: 'combined', air: 'none' };

/** `s` in another time: its two best known enemies and a force of its own; the ground, where that time has it, the kind and the weather stay. */
export function setupIn(s: BattleSetup, time: SetupTime): BattleSetup {
  if (time === s.time) return s;
  const field = setupGrounds(time).includes(s.field) ? s.field : SETUP_DEFAULT.field;
  return { ...s, time, west: 'FRA', east: time === '1938' ? SETUP_DEFAULT.east : 'HAB', field, forces: time === '1938' ? SETUP_DEFAULT.forces : 'divisions', air: 'none' };
}

/** The diorama's page on that battle, beside the game's own page: the player orders every ball, or every ship. */
export function setupAddress(s: BattleSetup): string {
  if (s.field === 'sea') return `diorama.html?${new URLSearchParams({ sea: '1', west: s.west, east: s.east }).toString()}`;
  const q = new URLSearchParams({ west: s.west, east: s.east, map: s.field, battle: s.kind });
  if (s.time !== '1938') q.set('world', s.time);
  if (s.weather) q.set('weather', s.weather);
  const forces = { ...SETUP_FORCES, ...SETUP_FORCES_OLD }[s.forces];
  if (forces) q.set('forces', `${forces}:${forces}`);
  const air = SETUP_AIR[s.air];
  if (air[0] || air[1]) q.set('air', `${air[0]}:${air[1]}`);
  return `diorama.html?${q.toString()}`;
}
