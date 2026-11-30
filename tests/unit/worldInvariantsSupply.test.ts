import { describe, expect, it } from 'vitest';
import { worldBreaks } from '../helpers/worldInvariants';

// ROADMAP R256 (ADR-1202): the supply rule (`tests/helpers/worldInvariants.ts`) on two 1938 worlds and two random ones:
// no land formation at peace with the holder of its ground, and none at home in no war, is found dry two days running.
// Red before R256 (a stranger was fed in the replay alone).

describe('the armies at peace are fed (ROADMAP R256)', () => {
  for (const seed of [7019, 2207]) {
    it(`1938, seed ${seed}`, () => {
      expect(worldBreaks({ seed, days: 270, rules: ['supply'] })).toEqual([]);
    }, 120_000);
  }
  for (const seed of [7, 11]) {
    it(`the random world of 60, seed ${seed}`, () => {
      expect(worldBreaks({ seed, days: 270, world: 'random', nations: 60, rules: ['supply'] })).toEqual([]);
    }, 120_000);
  }
});
