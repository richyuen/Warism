import { describe, expect, it } from 'vitest';
import { CROUCH, DROP_HEIGHT, FLAT, JUMP, LEAP_HEIGHT, PANCAKE_PX, drawPancake, drawPancakeReach, pancakeLift, pancakeRadii, SINK, WALK, type PancakeView } from '../../src/render/fx/pancake';
import { PancakePhase } from '../../src/sim/systems/pancake';

// ROADMAP R423: the pancake's picture has the sim's phases and radius, falls in from the sky and leaps in an arc.

const geo = { w: 2048, h: 1024, kmPerCell: 20, wrapX: true };
const at = (over: Partial<PancakeView>): PancakeView => ({ x: 0, y: 0, phase: WALK, t: 0, walked: 0, drop: 1, facing: 1, ...over });

describe("the giant pancake's picture (ROADMAP R423)", () => {
  it("has the sim's phases", () => {
    expect([WALK, CROUCH, JUMP, FLAT, SINK]).toEqual([PancakePhase.Walk, PancakePhase.Crouch, PancakePhase.Jump, PancakePhase.Flat, PancakePhase.Sink]);
  });

  it('is drawn one size far out (ROADMAP R425) and as large as its reach close in (ROADMAP R433)', () => {
    const reach = { rx: 3.4, ry: 3.1 };
    const calls: number[] = [];
    const scales: number[][] = [];
    const ctx = new Proxy({}, { get: (_, k) => (k === 'ellipse' || k === 'arc' ? (...a: number[]) => void calls.push(k === 'arc' ? a[2]! : Math.max(a[2]!, a[3]!)) : k === 'scale' ? (...a: number[]) => void scales.push(a) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true }) as unknown as CanvasRenderingContext2D;
    const sizes = [0.5, 3, 14, 20, 200].map((scale) => {
      calls.length = 0;
      const shown = drawPancake(ctx, at({ x: 100, y: 100 }), reach, { cx: 100, cy: 100, scale }, geo, 800, 600, 0);
      return [shown!.r, Math.max(...calls)];
    });
    // Far out (the reach under 44 px): its least size, the same picture at each zoom.
    for (const s of sizes.slice(0, 3)) expect(s).toEqual([PANCAKE_PX, sizes[0]![1]]);
    // Close in: the reach from north to south, and the picture larger by as much.
    expect(sizes[3]![0]).toBeCloseTo(3.1 * 20, 9);
    expect(sizes[4]![0]).toBeCloseTo(3.1 * 200, 9);
    expect(sizes[3]![1]! / sizes[0]![1]!).toBeCloseTo((3.1 * 20) / PANCAKE_PX, 9);
    // Never smaller than its least size, across or down; the size changes without a jump where the reach passes it.
    expect(pancakeRadii(reach, 0.01)).toEqual([PANCAKE_PX, PANCAKE_PX]);
    expect(pancakeRadii(reach, PANCAKE_PX / 3.1)[1]).toBeCloseTo(PANCAKE_PX, 9);
    expect(pancakeRadii(reach, 100)).toEqual([340, 310]);
    // Lying there it is the reach's own oval: as wide as the ring, the disc stretched across by as much.
    scales.length = 0;
    const lying = drawPancake(ctx, at({ x: 100, y: 100, phase: FLAT, t: 0.5 }), reach, { cx: 100, cy: 100, scale: 100 }, geo, 800, 600, 0)!;
    expect(lying.r).toBeCloseTo(310, 9);
    expect(scales[0]![0]).toBeCloseTo(3.4 / 3.1, 9);
    expect(scales[0]![1]).toBe(1);
    scales.length = 0;
    drawPancake(ctx, at({ x: 100, y: 100, phase: FLAT, t: 0.5 }), reach, { cx: 100, cy: 100, scale: 2 }, geo, 800, 600, 0);
    expect(scales[0]).toEqual([1, 1]);
  });

  it('the ring is drawn at the reach it is given, growing with the zoom, dashed until the pancake lies there (ROADMAP R432)', () => {
    const reach = { rx: 3.4, ry: 3.1 };
    const drawn: { rx: number; ry: number }[] = [];
    const dashes: number[][] = [];
    const ctx = new Proxy({}, { get: (_, k) => (k === 'ellipse' ? (...a: number[]) => void drawn.push({ rx: a[2]!, ry: a[3]! }) : k === 'setLineDash' ? (d: number[]) => void dashes.push(d) : () => undefined), set: () => true }) as unknown as CanvasRenderingContext2D;
    for (const scale of [0.5, 3, 14, 200]) {
      drawn.length = 0;
      dashes.length = 0;
      const shown = drawPancakeReach(ctx, at({ x: 100, y: 512 }), reach, { cx: 100, cy: 512, scale }, geo, 800, 600)!;
      expect([shown.x, shown.y]).toEqual([400, 300]);
      expect([shown.rx, shown.ry]).toEqual([reach.rx * scale, reach.ry * scale]);
      expect(drawn).toEqual([{ rx: shown.rx, ry: shown.ry }]);
      expect(shown.flat).toBe(false);
      expect(dashes.some((d) => d.length > 0)).toBe(true);
    }
    // Lying there: said so, and no dash.
    dashes.length = 0;
    expect(drawPancakeReach(ctx, at({ x: 100, y: 512, phase: FLAT }), reach, { cx: 100, cy: 512, scale: 14 }, geo, 800, 600)!.flat).toBe(true);
    expect(dashes.every((d) => d.length === 0)).toBe(true);
    // Out of view, nothing.
    expect(drawPancakeReach(ctx, at({ x: 900, y: 512 }), reach, { cx: 100, cy: 512, scale: 14 }, geo, 800, 600)).toBeNull();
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
