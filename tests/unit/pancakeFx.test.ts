import { describe, expect, it } from 'vitest';
import { CROUCH, DROP_HEIGHT, FLAT, JUMP, LEAP_HEIGHT, PANCAKE_PX, drawPancake, pancakeLift, SINK, WALK, type PancakeView } from '../../src/render/fx/pancake';
import { PancakePhase } from '../../src/sim/systems/pancake';

// ROADMAP R423: the pancake's picture has the sim's phases and radius, falls in from the sky and leaps in an arc.

const geo = { w: 2048, h: 1024, kmPerCell: 20, wrapX: true };
const at = (over: Partial<PancakeView>): PancakeView => ({ x: 0, y: 0, phase: WALK, t: 0, walked: 0, drop: 1, facing: 1, ...over });

describe("the giant pancake's picture (ROADMAP R423)", () => {
  it("has the sim's phases", () => {
    expect([WALK, CROUCH, JUMP, FLAT, SINK]).toEqual([PancakePhase.Walk, PancakePhase.Crouch, PancakePhase.Jump, PancakePhase.Flat, PancakePhase.Sink]);
  });

  it('is drawn one size at every zoom (ROADMAP R425)', () => {
    const calls: number[] = [];
    const ctx = new Proxy({}, { get: (_, k) => (k === 'ellipse' || k === 'arc' ? (...a: number[]) => void calls.push(k === 'arc' ? a[2]! : Math.max(a[2]!, a[3]!)) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true }) as unknown as CanvasRenderingContext2D;
    const sizes = [0.5, 3, 14, 200].map((scale) => {
      calls.length = 0;
      const shown = drawPancake(ctx, at({ x: 100, y: 100 }), { cx: 100, cy: 100, scale }, geo, 800, 600, 0);
      return [shown!.r, Math.max(...calls)];
    });
    for (const s of sizes) expect(s).toEqual([PANCAKE_PX, sizes[0]![1]]);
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
