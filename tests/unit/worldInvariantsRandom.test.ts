import { describe, expect, it } from 'vitest';
import { worldBreaks } from '../helpers/worldInvariants';

// ROADMAP R4, R256: every rule set of `tests/helpers/worldInvariants.ts` on four random worlds of 60 nations, one run a
// world (ROADMAP R509, ADR-1405; `worldInvariants1938.test.ts` tells of the sets).

describe('the rules of the other systems (ROADMAP R4, R256): the random world', () => {
  for (const [seed, days] of [[7, 270], [11, 270], [23, 180], [8821, 180]] as const) {
    it(`the random world of 60, seed ${seed}, ${days} days`, () => {
      expect(worldBreaks({ seed, days, world: 'random', nations: 60 })).toEqual([]);
    }, 300_000);
  }
});
