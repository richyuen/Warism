import { describe, expect, it } from 'vitest';
import { diploBreaks } from '../helpers/diploInvariants';

// ADR-804: the rules of war and peace (ADR-803) with the new-game options the other two files leave
// at their defaults, since a feature rides on all of them: the heroes on (PLAN 7.184) with random
// diplomacy, and the random world of 60 nations (ADR-108) and of three (R217).

describe('the rules of war and peace hold together: the heroes and the random world (ADR-804)', () => {
  it('seed 8821, random diplomacy, heroes on: no land held at peace, no silent exit, no war in a realm, no bond refused', () => {
    expect(diploBreaks({ seed: 8821, diplomacy: 'random', heroes: true, days: 180, probeDays: [30, 90, 150], perKind: 4 })).toEqual([]);
  }, 300_000);

  it('the random world of 60, seed 7, random diplomacy: the same rules', () => {
    expect(diploBreaks({ seed: 7, diplomacy: 'random', world: 'random', nations: 60, days: 180, probeDays: [30, 90, 150], perKind: 4 })).toEqual([]);
  }, 300_000);

  // ROADMAP R217: a random world of three whose nation 2 has its whole army on its capital's continent and its borders on
  // another land (red before: its massing on 3 begun on day 5 with no man there; and seed 7's 60 on day 131, 58 on 28).
  it('the random world of 3, seed 89404: the same rules, no massing begun with no man on its border', () => {
    expect(diploBreaks({ seed: 89404, diplomacy: 'scenario', world: 'random', nations: 3, days: 180, probeDays: [60, 150], perKind: 4 })).toEqual([]);
  }, 300_000);

  // ROADMAP R268 (critic run 94, R94-B1): Lithuania's massing on Poland, its men at the border, whose one cell the Soviet Union
  // took later in the hour (red before: the checker asked the hour's end).
  it('seed 94003, random diplomacy: a border taken in the hour its massing began is no broken rule', () => {
    expect(diploBreaks({ seed: 94003, diplomacy: 'random', days: 52, probeDays: [], perKind: 4 })).toEqual([]);
  }, 300_000);

  // ROADMAP R360 (critic run 98, R98-B3): the war the seed drew for the start, the Netherlands' on Brazil (land neighbours
  // by Suriname; `randomDiplomacy`, ADR-785), was told in the first hour's events and read as the AI's: `lift` broke
  // ("0 men to lift for a room of 0"). The start's wars are no war the sim declares in its own hours.
  it("seed 97003, random diplomacy: the start's wars are no declaration of the AI's", () => {
    expect(diploBreaks({ seed: 97003, diplomacy: 'random', days: 1, probeDays: [], perKind: 4 })).toEqual([]);
  }, 300_000);
});
