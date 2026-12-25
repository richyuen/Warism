import { describe, expect, it } from 'vitest';
import { TAGS_1938 } from '../../src/sim/scenario1938';
import type { Sim } from '../../src/sim/sim';
import { basePlace } from '../../src/sim/systems/air';
import { worldBreaks } from '../helpers/worldInvariants';

// ROADMAP R4a, R4d: what no half year of 1938 brings by itself, made by God on seed 7019, and every rule set of
// `tests/helpers/worldInvariants.ts` on it (ROADMAP R509, ADR-1405; `worldInvariants1938.test.ts` tells of the sets).
// Each has a world to itself: the act changes the course of the run after it.

const SOV = TAGS_1938.indexOf('SOV') + 1;

/** God's three warheads to the Soviet Union, and a launch by its first strategic bomber, 3 cells east of its base. */
function sovietStrike(s: Sim): void {
  const w = s.world;
  w.warheads.set(SOV, { stock: 3, paid: 0 });
  const rules = w.rules!;
  for (const [id, base] of [...w.wingBase].sort((a, b) => a[0] - b[0])) {
    const first = rules.templates[w.formations.cols.template[id]!]!.elements[0]!;
    if (w.formations.cols.nation[id] !== SOV || base <= 0 || rules.units[first.unit]!.cls !== 'bomber_str') continue;
    const [x, y] = basePlace(w, base)!;
    s.command({ kind: 'launchNuke', nation: SOV, x: x + 3, y, missile: false });
    return;
  }
  throw new Error('no Soviet strategic bomber at an airbase');
}

describe('the rules of the other systems (ROADMAP R4a, R4d): 1938 as God changes it', () => {
  // So that the bankrupt months are checked (the desertion share). Red with no desertion (Poland's formation 558).
  it('seed 7019: Poland starts 800 in debt', () => {
    expect(worldBreaks({ seed: 7019, days: 180, bankrupt: [['POL', -800]] })).toEqual([]);
  }, 300_000);

  // In half a year no AI strikes. Red with a launch that spends no warhead, and with a missile launched without the tech.
  it('seed 7019: God arms the Soviet Union, which strikes by bomber', () => {
    let after = -1;
    const lines = worldBreaks({
      seed: 7019,
      days: 180,
      acts: [
        { day: 10, act: sovietStrike },
        { day: 11, act: (s) => (after = s.world.warheads.get(SOV)?.stock ?? -1) },
      ],
    });
    expect(lines).toEqual([]);
    // The bomber took off: one warhead of the three is spent.
    expect(after).toBe(2);
  }, 300_000);
});
