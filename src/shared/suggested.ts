/** How hard a suggested nation is to lead: what its AI alone keeps of it, measured (ADR-1211). */
export type Challenge = 'easy' | 'medium' | 'hard';

/** The nations suggested to a player of 1938 (ROADMAP R278), by how they fare with nobody at the helm. */
export const SUGGESTED: readonly { tag: string; challenge: Challenge }[] = [
  { tag: 'USA', challenge: 'easy' },
  { tag: 'SOV', challenge: 'easy' },
  { tag: 'GER', challenge: 'medium' },
  { tag: 'JAP', challenge: 'medium' },
  { tag: 'CHI', challenge: 'hard' },
  { tag: 'POL', challenge: 'hard' },
];

/** The replay's year offered first: the war in the west begins within months. 1938 is quiet until September 1939. */
export const WATCH_YEAR = 1940;
/** The nations of a random world rolled from its card. */
export const ROLL_NATIONS = 60;
