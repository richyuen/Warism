import { describe, expect, it } from 'vitest';
import { formationResult, parseForces } from '../../src/app/diorama/forces';
import { unitRule } from '../../src/app/diorama/rules';

// ROADMAP R400 (found at R394's gate; ADR-1322): a battle fought by hand once came back one man off: 6,381 men left in
// the formation's panel where the diorama's summary said 6,382. The game counts a formation's men as its elements'
// strengths by their units' men, rounded (`recomputeStrength`), before the battle and after it; the diorama rounded
// the men lost by themselves, and a unit's men are not whole (its manpower over its size). What the summary says was
// lost is the men before less the men after, as the game will count them.

const men = (elements: readonly { unit: string; strength: number }[]): number => Math.round(elements.reduce((sum, e) => sum + e.strength * unitRule(e.unit).menPerUnit, 0));

describe('a formation\'s men lost by hand', () => {
  it('are its men before less its men after, to the man, whatever the shares lost', () => {
    let seed = 12345;
    const random = (): number => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const templates = ['infantry_div', 'panzer_div'];
    let fractional = 0;
    let cases = 0;
    for (let n = 0; n < 4000; n++) {
      const [f] = parseForces(`${templates[n % templates.length]}%${(0.2 + 0.8 * random()).toFixed(3)}`);
      if (f!.elements.some((e) => !Number.isInteger(unitRule(e.unit).menPerUnit))) fractional++;
      const shares = new Map(f!.elements.map((e) => [e.unit, random()]));
      const r = formationResult(f!, 0, (unit) => shares.get(unit) ?? null, random(), 1, false);
      expect(r.men, 'its men at the start').toBe(men(f!.elements));
      expect(r.lost, `case ${n}: ${JSON.stringify(f!.elements)} to ${JSON.stringify(r.elements)}`).toBe(r.men - men(r.elements));
      cases++;
    }
    expect(cases).toBe(4000);
    // The case that was a man off needs a unit whose men are not whole.
    expect(fractional).toBeGreaterThan(0);
  });
});
