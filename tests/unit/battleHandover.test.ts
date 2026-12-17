import { describe, expect, it } from 'vitest';
import { handoverBallPx, handoverOf } from '../../src/shared/battleHandover';

// ROADMAP R395: where the map hands a battle over to the diorama, by the width of a ball on the screen.
describe('handoverBallPx', () => {
  for (const [w, h] of [[393, 852], [852, 393], [1600, 900], [2560, 1440]] as const) {
    it(`follows the player's zoom between a least and a most, at ${w} x ${h}`, () => {
      const far = handoverBallPx(w, h, 0, false);
      const near = handoverBallPx(w, h, Infinity, false);
      expect(far).toBeGreaterThanOrEqual(6);
      expect(near).toBeGreaterThan(far);
      const between = (far + near) / 2;
      expect(handoverBallPx(w, h, between, false)).toBe(between);
      expect(handoverBallPx(w, h, 0, true)).toBeGreaterThan(far);
    });
  }
  it("is no closer than the diorama's own view once that is told, and is left where it is farther", () => {
    expect(handoverBallPx(393, 852, 400, false, 9)).toBe(9);
    expect(handoverBallPx(393, 852, 7, false, 9)).toBe(7);
  });
});

describe('handoverOf', () => {
  it('takes a size and a way, and nothing of another shape', () => {
    expect(handoverOf({ ballPx: 10, facing: [1, -0.5] })).toEqual({ ballPx: 10, facing: [1, -0.5] });
    expect(handoverOf({ ballPx: 10, facing: [0, 0] })).toEqual({ ballPx: 10, facing: null });
    expect(handoverOf({ ballPx: 10 })).toEqual({ ballPx: 10, facing: null });
    for (const x of [undefined, null, 3, {}, { ballPx: 0 }, { ballPx: NaN }, { ballPx: '10' }]) expect(handoverOf(x)).toBeNull();
  });
});
