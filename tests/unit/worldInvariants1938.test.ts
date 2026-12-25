import { describe, expect, it } from 'vitest';
import { worldBreaks } from '../helpers/worldInvariants';

// ROADMAP R4, R256: the rules of the systems other than war and peace on four 1938 worlds, every rule set
// (`RULE_SETS`; what each says stands in `tests/helpers/worldInvariants.ts`) on every hour of one run a world. Until
// ROADMAP R509 (ADR-1405) each set had its own file and stepped the same worlds again. The other worlds:
// `worldInvariantsRandom`, `worldInvariantsHeroes`, `worldInvariantsActs`.
//
// What each set was seen red on, as it was made:
//   economy  a doubled income (21 lines on 7019); no desertion (Poland's formation 558; R4a, `worldInvariantsActs`);
//   navy     a formation aboard left behind its transports (14 lines on 7019 to day 400), one kept afloat after they
//            sank (England's formation 279, day 287; R4b);
//   air      a launch out of range (2 lines on 7019 to day 400), a carrier's wing not moved with its fleet (2), a taken
//            airbase kept (19; R4c);
//   nukes    a launch that spends no warhead (the stockpile "grew by 1, 0 built"), a missile launched without the
//            tech (R4d, `worldInvariantsActs`);
//   bonds    the code before ADR-810: puppets of puppets on 1009, 2207, 3739 and the random world 11 within two years (R4e);
//   heroes   the old annexation, which handed a dead nation's heroes to the taker (R9, `heroes.test.ts` makes one);
//   supply   the code before R256 (a stranger was fed in the replay alone).
//
// Nine months on two of them, as long as the supply rule asks; half a year on the others.

describe('the rules of the other systems (ROADMAP R4, R256): 1938', () => {
  for (const [seed, days] of [[7019, 270], [2207, 270], [3739, 180], [1009, 180]] as const) {
    it(`1938, seed ${seed}, ${days} days`, () => {
      expect(worldBreaks({ seed, days })).toEqual([]);
    }, 300_000);
  }
});
