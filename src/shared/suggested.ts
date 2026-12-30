import type { WorldId } from './scenarios';

/** How hard a suggested nation is to lead: what its AI alone keeps of it, measured, and what it opens on where that says more (ADR-1211, ADR-1415). */
export type Challenge = 'easy' | 'medium' | 'hard';

/** What a world's card on the title offers to lead: six nations, and the one chosen as the page opens. */
export interface Suggested {
  readonly nations: readonly { readonly tag: string; readonly challenge: Challenge }[];
  readonly first: string;
}

/** The nations each world's card suggests (ROADMAP R278, R525, R537), by how they fare with nobody at the helm. */
export const SUGGESTED: Readonly<Record<WorldId, Suggested>> = {
  '1938': {
    nations: [
      { tag: 'USA', challenge: 'easy' },
      { tag: 'SOV', challenge: 'easy' },
      { tag: 'GER', challenge: 'medium' },
      { tag: 'JAP', challenge: 'medium' },
      { tag: 'CHI', challenge: 'hard' },
      { tag: 'POL', challenge: 'hard' },
    ],
    first: 'GER',
  },
  // Denmark is medium for its war within weeks, Austria hard for its risings (ADR-1415): the empire most of them are against is the one chosen.
  '1848': {
    nations: [
      { tag: 'FRA', challenge: 'easy' },
      { tag: 'RUE', challenge: 'easy' },
      { tag: 'PRE', challenge: 'medium' },
      { tag: 'DEN', challenge: 'medium' },
      { tag: 'HAB', challenge: 'hard' },
      { tag: 'SRD', challenge: 'hard' },
    ],
    first: 'HAB',
  },
  // ADR-1432; France is chosen: whose wars they are.
  '1805': {
    nations: [
      { tag: 'FRA', challenge: 'easy' },
      { tag: 'RUE', challenge: 'easy' },
      { tag: 'ENG', challenge: 'medium' },
      { tag: 'HAB', challenge: 'medium' },
      { tag: 'PRE', challenge: 'hard' },
      { tag: 'ESP', challenge: 'hard' },
    ],
    first: 'FRA',
  },
};

/** The replay's year offered first: the war in the west begins within months. 1938 is quiet until September 1939. */
export const WATCH_YEAR = 1940;
/** The nations of a random world rolled from its card. */
export const ROLL_NATIONS = 60;
