import { describe, expect, it } from 'vitest';
import { CROUCH, DROP_HEIGHT, FLAT, JUMP, LEAP_HEIGHT, PANCAKE_DRAW_KM, PANCAKE_MIN_PX, pancakeLift, pancakeRadius, SINK, WALK, type PancakeView } from '../../src/render/fx/pancake';
import { PANCAKE_KM, PancakePhase } from '../../src/sim/systems/pancake';

// ROADMAP R423: the pancake's picture has the sim's phases and radius, falls in from the sky and leaps in an arc.

const geo = { w: 2048, h: 1024, kmPerCell: 20, wrapX: true };
const at = (over: Partial<PancakeView>): PancakeView => ({ x: 0, y: 0, phase: WALK, t: 0, walked: 0, drop: 1, facing: 1, ...over });

describe("the giant pancake's picture (ROADMAP R423)", () => {
  it("has the sim's phases and its radius", () => {
    expect([WALK, CROUCH, JUMP, FLAT, SINK]).toEqual([PancakePhase.Walk, PancakePhase.Crouch, PancakePhase.Jump, PancakePhase.Flat, PancakePhase.Sink]);
    expect(PANCAKE_DRAW_KM).toBe(PANCAKE_KM);
    // The ground it lies on at a zoom where that is large; never smaller than can be seen.
    expect(pancakeRadius({ cx: 0, cy: 0, scale: 20 }, geo)).toBe(60);
    expect(pancakeRadius({ cx: 0, cy: 0, scale: 0.5 }, geo)).toBe(PANCAKE_MIN_PX);
  });

  it('comes down from the sky, ever lower, and stands; leaps in an arc and comes down again', () => {
    expect(pancakeLift(at({ drop: 0 }))).toBe(DROP_HEIGHT);
    const fall = [0, 0.25, 0.5, 0.75, 1].map((drop) => pancakeLift(at({ drop })));
    for (let i = 1; i < fall.length; i++) expect(fall[i]).toBeLessThan(fall[i - 1]!);
    expect(fall[4]).toBe(0);
    expect(pancakeLift(at({ phase: CROUCH, t: 0.5 }))).toBe(0);
    expect(pancakeLift(at({ phase: JUMP, t: 0 }))).toBe(0);
    expect(pancakeLift(at({ phase: JUMP, t: 0.5 }))).toBeCloseTo(LEAP_HEIGHT, 12);
    expect(pancakeLift(at({ phase: JUMP, t: 1 }))).toBeCloseTo(0, 12);
    expect(pancakeLift(at({ phase: FLAT, t: 0.5 }))).toBe(0);
  });
});
