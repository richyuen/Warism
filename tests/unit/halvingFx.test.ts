import { describe, expect, it } from 'vitest';
import { BURST_MS, BURST_POINTS, drawHalving, FADE_MS, HALVING_MS, HOLD_MS, MOTES, RISE_MS, SNAP_MS, WHIP_MS } from '../../src/render/fx/halving';

// ROADMAP R429: the Halve's art is a hand that comes up, snaps at SNAP_MS and goes to dust, and nothing once it is over.
// ROADMAP R434: the snap reads as one: the thumb and the middle finger come together and press, the finger whips down
// onto the heel of the hand, a burst and its sound's bows say where, and the hand is held as it snapped before it goes.

/** A canvas context that counts what is drawn: the lines, the discs and bows, the fills of the whole screen, the closed shapes filled. */
function counting(): { ctx: CanvasRenderingContext2D; n: { lines: number; arcs: number; rects: number; closed: number; curves: number } } {
  const n = { lines: 0, arcs: 0, rects: 0, closed: 0, curves: 0 };
  const count: Record<string, () => void> = { lineTo: () => void n.lines++, arc: () => void n.arcs++, fillRect: () => void n.rects++, closePath: () => void n.closed++, quadraticCurveTo: () => void n.curves++ };
  const ctx = new Proxy({}, { get: (_, k) => count[String(k)] ?? (() => {}), set: () => true }) as unknown as CanvasRenderingContext2D;
  return { ctx, n };
}

describe("the Halve's picture (ROADMAP R429, R434)", () => {
  it('the hand comes up whole, its fingers closing; snaps at its time; is held, and goes to dust; over, nothing is drawn', () => {
    const at = (ms: number) => {
      const { ctx, n } = counting();
      return { shown: drawHalving(ctx, 1600, 900, ms), n };
    };
    // Coming up: ever more of it, the thumb and the middle finger ever nearer, no dust, no flash, no burst.
    const rise = [0, RISE_MS / 2, RISE_MS, SNAP_MS - 1].map((ms) => at(ms));
    expect(rise.map((r) => r.shown!.snapped)).toEqual([false, false, false, false]);
    expect(rise[0]!.shown!.hand).toBe(0);
    expect(rise[1]!.shown!.hand).toBeGreaterThan(0.5);
    expect(rise[2]!.shown!.hand).toBe(1);
    expect(rise[0]!.shown!.apart).toBe(1);
    expect(rise[1]!.shown!.apart).toBeLessThan(rise[0]!.shown!.apart);
    expect(rise[2]!.shown!.apart).toBeLessThan(rise[1]!.shown!.apart);
    // Pressed, tip to tip, before the snap: for a third of the time to it at the least.
    expect(at(SNAP_MS * 0.67).shown!.apart).toBe(0);
    expect(rise[3]!.shown!).toMatchObject({ apart: 0, whip: 0, burst: 0, dust: 0 });
    expect(rise[3]!.n.rects).toBe(1);
    expect(rise[3]!.n.curves).toBe(0);
    // The snap: the finger is down within the whip, the flash over the dusk, the smear of its way, the burst's two
    // stars and the six bows of its sound, the hand whole.
    expect(at(SNAP_MS + WHIP_MS / 2).shown!.whip).toBeCloseTo(0.5, 9);
    const snap = at(SNAP_MS + WHIP_MS);
    expect(snap.shown!).toMatchObject({ snapped: true, whip: 1, hand: 1 });
    expect(snap.shown!.burst).toBeGreaterThan(0.9);
    expect(snap.n.rects).toBe(2);
    expect(snap.n.curves).toBe(1);
    expect(snap.n.closed).toBe(rise[3]!.n.closed + 2);
    expect(snap.n.lines).toBe(rise[3]!.n.lines + 2 * (BURST_POINTS * 2 - 1));
    expect(snap.n.arcs).toBeGreaterThanOrEqual(rise[3]!.n.arcs + 6);
    // Held as it snapped: whole, the finger down, until the hold is over; the burst gone before then.
    const held = at(SNAP_MS + HOLD_MS);
    expect(held.shown!).toMatchObject({ hand: 1, whip: 1, burst: 0 });
    expect(BURST_MS).toBeLessThan(HOLD_MS);
    expect(held.n.closed).toBe(rise[3]!.n.closed);
    // The dust: every mote, the hand fading, then gone before the dust.
    const dust = at(SNAP_MS + HOLD_MS + FADE_MS * 0.6);
    expect(dust.shown!.dust).toBeGreaterThan(0.5);
    expect(dust.shown!.hand).toBeLessThan(0.5);
    expect(dust.shown!.hand).toBeGreaterThan(0);
    expect(dust.n.arcs).toBe(MOTES + 1 + rise[3]!.n.arcs);
    const late = at(SNAP_MS + HOLD_MS + FADE_MS + 1);
    expect(late.shown!.hand).toBe(0);
    expect(late.shown!.dust).toBeGreaterThan(0);
    expect(late.n.lines).toBe(0);
    expect(late.n.arcs).toBe(MOTES + 1);
    expect(at(HALVING_MS).shown).toBeNull();
    expect(at(HALVING_MS).n).toEqual({ lines: 0, arcs: 0, rects: 0, closed: 0, curves: 0 });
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
