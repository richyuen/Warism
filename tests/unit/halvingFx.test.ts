import { describe, expect, it } from 'vitest';
import { drawHalving, HALVING_MS, MOTES, RISE_MS, SNAP_MS } from '../../src/render/fx/halving';

// ROADMAP R429: the Halve's art is a hand that comes up, snaps at SNAP_MS and goes to dust, and nothing once it is over.

/** A canvas context that counts what is drawn: the lines (the fingers, the seams), the discs (the motes), the fills of the whole screen. */
function counting(): { ctx: CanvasRenderingContext2D; n: { lines: number; arcs: number; rects: number } } {
  const n = { lines: 0, arcs: 0, rects: 0 };
  const ctx = new Proxy({}, { get: (_, k) => (k === 'lineTo' ? () => void n.lines++ : k === 'arc' ? () => void n.arcs++ : k === 'fillRect' ? () => void n.rects++ : () => {}), set: () => true }) as unknown as CanvasRenderingContext2D;
  return { ctx, n };
}

describe("the Halve's picture (ROADMAP R429)", () => {
  it('the hand comes up whole, snaps at its time, and goes to dust; over, nothing is drawn', () => {
    const at = (ms: number) => {
      const { ctx, n } = counting();
      return { shown: drawHalving(ctx, 1600, 900, ms), n };
    };
    // Coming up: ever more of it, no dust, no flash.
    const rise = [0, RISE_MS / 2, RISE_MS, SNAP_MS - 1].map((ms) => at(ms));
    expect(rise.map((r) => r.shown!.snapped)).toEqual([false, false, false, false]);
    expect(rise[0]!.shown!.hand).toBe(0);
    expect(rise[1]!.shown!.hand).toBeGreaterThan(0.5);
    expect(rise[2]!.shown!.hand).toBe(1);
    expect(rise[3]!.shown!.dust).toBe(0);
    expect(rise[3]!.n.rects).toBe(1);
    expect(rise[3]!.n.arcs).toBe(4);
    // The snap: the flash over the dusk, the ring, the spark's eight rays, the hand still whole.
    const snap = at(SNAP_MS + 20);
    expect(snap.shown!.snapped).toBe(true);
    expect(snap.shown!.hand).toBeGreaterThan(0.95);
    expect(snap.n.rects).toBe(2);
    expect(snap.n.lines).toBe(rise[3]!.n.lines + 8);
    // The dust: every mote, the hand fading, then gone before the dust.
    const dust = at(SNAP_MS + 600);
    expect(dust.shown!.dust).toBeGreaterThan(0.5);
    expect(dust.shown!.hand).toBeLessThan(0.5);
    expect(dust.n.arcs).toBe(MOTES + 1 + 4);
    const late = at(HALVING_MS - 600);
    expect(late.shown!.hand).toBe(0);
    expect(late.shown!.dust).toBeGreaterThan(0);
    expect(late.n.lines).toBe(0);
    expect(at(HALVING_MS).shown).toBeNull();
    expect(at(HALVING_MS).n).toEqual({ lines: 0, arcs: 0, rects: 0 });
    expect(at(-1).shown).toBeNull();
  });

  it('is the same picture each time', () => {
    const log = (): string[] => {
      const calls: string[] = [];
      const ctx = new Proxy({}, { get: (_, k) => (...a: number[]) => void calls.push(`${String(k)}(${a.join(',')})`), set: () => true }) as unknown as CanvasRenderingContext2D;
      drawHalving(ctx, 800, 600, SNAP_MS + 700);
      return calls;
    };
    expect(log()).toEqual(log());
  });
});
