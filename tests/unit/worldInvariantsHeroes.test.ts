import { describe, expect, it } from 'vitest';
import { worldBreaks } from '../helpers/worldInvariants';

// ROADMAP R9 (ADR-812), R4c: every rule set of `tests/helpers/worldInvariants.ts` on five 1938 worlds with the heroes on,
// one run a world (ROADMAP R509, ADR-1405; `worldInvariants1938.test.ts` tells of the sets). The heroes' own: a hero's
// formation is its roster nation's, no row has two, and a row with no hero waits to return. On 5591 a carrier closes in
// a sea battle of one hour (the air's).

describe('the rules of the other systems (ROADMAP R9, R4c): 1938 with heroes', () => {
  for (const [seed, days] of [[7019, 180], [2207, 180], [3739, 180], [1009, 180], [5591, 170]] as const) {
    it(`1938 with heroes, seed ${seed}, ${days} days`, () => {
      expect(worldBreaks({ seed, days, heroes: true })).toEqual([]);
    }, 300_000);
  }
});
