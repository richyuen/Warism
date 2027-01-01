import { describe, expect, it } from 'vitest';
import { heldStacks, MarkerStacks, NUDGE_MAX_PX, NUDGE_MS, nudgeApart, partAlong, shareUnder, STACK_HOLD, STACK_RULE, STACK_RULE_TIGHT, STACK_UNDER, stackMarkers, type StackItem } from '../../src/render/units/markerStacks';
import { FADE_MS } from '../../src/render/timing';

// PLAN 2.7s1: markers of one nation that stand on each other are one marker. On Spain's front
// after two weeks, at 1200 m/px, 13 pairs of markers of one nation were more than a quarter
// under each other, and the number of the one underneath could not be read.

const W = 26;
const H = 29;
const m = (id: number, nation: number, x: number, y: number, strength: number): StackItem => ({ id, nation, x, y, strength });
const shown = (r: ReturnType<typeof stackMarkers>): number[] => [...r].filter(([, s]) => s.into === null).map(([id]) => id).sort((a, b) => a - b);

describe('marker stacks (PLAN 2.7s1)', () => {
  it('how much of a box is under another', () => {
    expect(shareUnder({ x: 0, y: 0 }, { x: 0, y: 0 }, W, H)).toBe(1);
    expect(shareUnder({ x: 0, y: 0 }, { x: 13, y: 0 }, W, H)).toBeCloseTo(0.5, 12);
    expect(shareUnder({ x: 0, y: 0 }, { x: 13, y: 14.5 }, W, H)).toBeCloseTo(0.25, 12);
    expect(shareUnder({ x: 0, y: 0 }, { x: 26, y: 0 }, W, H)).toBe(0);
    expect(shareUnder({ x: 0, y: 0 }, { x: 0, y: 40 }, W, H)).toBe(0);
  });

  it('a marker on a stronger one of its nation goes into it: the men of both, and whom it stands for', () => {
    const r = stackMarkers([m(1, 7, 0, 0, 500), m(2, 7, 5, 3, 300), m(3, 7, 100, 0, 400)], W, H);
    expect(shown(r)).toEqual([1, 3]);
    expect(r.get(1)).toEqual({ into: null, total: 800, members: [1, 2] });
    expect(r.get(2)).toEqual({ into: 1, total: 0, members: [] });
    expect(r.get(3)).toEqual({ into: null, total: 400, members: [3] });
    // Nothing is dropped: the shown markers stand for every formation, once.
    expect([...r.values()].flatMap((s) => s.members).sort()).toEqual([1, 2, 3]);
    expect([...r.values()].reduce((a, s) => a + s.total, 0)).toBe(1200);
  });

  it('the weaker goes into the stronger, wherever it is in the list; equal men: the lower id leads', () => {
    expect(shown(stackMarkers([m(1, 7, 0, 0, 300), m(2, 7, 5, 0, 500)], W, H))).toEqual([2]);
    expect(shown(stackMarkers([m(9, 7, 0, 0, 400), m(4, 7, 5, 0, 400)], W, H))).toEqual([4]);
  });

  it('markers of two nations are never one marker', () => {
    const r = stackMarkers([m(1, 7, 0, 0, 500), m(2, 8, 0, 0, 300)], W, H);
    expect(shown(r)).toEqual([1, 2]);
  });

  it('more than a quarter under: exactly a quarter is not', () => {
    // Side by side: under by (26 − dx) / 26.
    const at = (dx: number): number[] => shown(stackMarkers([m(1, 7, 0, 0, 500), m(2, 7, dx, 0, 300)], W, H));
    expect(STACK_UNDER).toBe(0.25);
    expect(at(19.5)).toEqual([1, 2]); // a quarter
    expect(at(19.4)).toEqual([1]);
    expect(at(26)).toEqual([1, 2]);
  });

  it('with two to go into, the one it is most under', () => {
    // Two leads 30 px apart, and a weaker marker between them, nearer the second.
    const r = stackMarkers([m(1, 7, 0, 0, 500), m(2, 7, 30, 0, 400), m(3, 7, 18, 0, 100)], W, H);
    expect(shown(r)).toEqual([1, 2]);
    expect(r.get(3)!.into).toBe(2);
    expect(r.get(2)).toMatchObject({ total: 500, members: [2, 3] });
  });

  it('a stack does not reach further than its lead: what is on a marker in it, and not on the lead, stands alone', () => {
    const r = stackMarkers([m(1, 7, 0, 0, 500), m(2, 7, 15, 0, 400), m(3, 7, 30, 0, 300)], W, H);
    expect(shown(r)).toEqual([1, 3]);
    expect(r.get(2)!.into).toBe(1);
  });

  it('a marker in a stack stays in until it is well clear of its lead', () => {
    const at = (dx: number, held: boolean): number[] => shown(stackMarkers([m(1, 7, 0, 0, 500), m(2, 7, dx, 0, 300)], W, H, (id) => held && id === 2));
    // Under by 0.154: out for a marker that comes, in for one that was in.
    expect(shareUnder({ x: 0, y: 0 }, { x: 22, y: 0 }, W, H)).toBeGreaterThan(STACK_HOLD);
    expect(at(22, false)).toEqual([1, 2]);
    expect(at(22, true)).toEqual([1]);
    // Under by 0.096: out.
    expect(shareUnder({ x: 0, y: 0 }, { x: 23.5, y: 0 }, W, H)).toBeLessThan(STACK_HOLD);
    expect(at(23.5, true)).toEqual([1, 2]);
  });

  describe('over time', () => {
    const far = [m(1, 7, 0, 0, 500), m(2, 7, 100, 0, 300)];
    const close = [m(1, 7, 0, 0, 500), m(2, 7, 5, 0, 300)];

    it('going into a stack is a fade in place; the lead shows the men of both at once', () => {
      const S = new MarkerStacks();
      expect([...S.frame(far, W, H, 0)]).toEqual([
        [1, { alpha: 1, strength: 500, members: [1], dx: 0, dy: 0 }],
        [2, { alpha: 1, strength: 300, members: [2], dx: 0, dy: 0 }],
      ]);
      expect(S.animating(0)).toBe(false);
      let last = 1;
      for (let t = 1000; t < 1000 + FADE_MS; t += 16) {
        const f = S.frame(close, W, H, t);
        expect(f.get(1)).toEqual({ alpha: 1, strength: 800, members: [1, 2], dx: 0, dy: 0 });
        const b = f.get(2)!;
        expect(b.strength).toBe(300); // its own number, where it stands, while it goes
        expect(b.members).toEqual([]);
        expect(b.alpha).toBeLessThanOrEqual(last);
        expect(last - b.alpha).toBeLessThan(0.15);
        last = b.alpha;
        expect(S.animating(t)).toBe(true);
      }
      expect(S.frame(close, W, H, 1000 + FADE_MS).get(2)!.alpha).toBe(0);
      expect(S.animating(1000 + FADE_MS + 100)).toBe(false);
      // And out again, by a fade: the lead shows its own men at once.
      const out = S.frame(far, W, H, 5000);
      expect(out.get(1)).toEqual({ alpha: 1, strength: 500, members: [1], dx: 0, dy: 0 });
      expect(out.get(2)).toMatchObject({ alpha: 0, strength: 300, members: [2] });
      expect(S.frame(far, W, H, 5000 + FADE_MS).get(2)!.alpha).toBe(1);
    });

    it('a marker new to the view takes its place at once: in a stack, or shown', () => {
      const S = new MarkerStacks();
      S.frame(far, W, H, 0);
      const f = S.frame([...far, m(3, 7, 2, 0, 100), m(4, 7, 300, 0, 100)], W, H, 16);
      expect(f.get(3)!.alpha).toBe(0);
      expect(f.get(4)!.alpha).toBe(1);
      expect(f.get(1)).toMatchObject({ strength: 600, members: [1, 3] });
      expect(S.animating(16)).toBe(false);
    });

    // PLAN 7.4f24: a formation made with a dead one's id (the table gives freed ids out again)
    // is a marker new to the view. It took the dead one's place in the fade: one that came out
    // where the dead one had been in a stack faded in, and one under a lead faded out.
    it("a marker whose id is another formation's now takes its place at once, as a new one", () => {
      const g = (it: StackItem, generation: number): StackItem => ({ ...it, generation });
      const S = new MarkerStacks();
      S.frame([g(close[0]!, 1), g(close[1]!, 1)], W, H, 0);
      expect(S.frame([g(close[0]!, 1), g(close[1]!, 1)], W, H, 16).get(2)!.alpha).toBe(0);
      // Formation 2 is gone; the next one made has its id and stands far off: shown at once.
      const out = S.frame([g(far[0]!, 1), g(far[1]!, 2)], W, H, 1000);
      expect(out.get(2)).toEqual({ alpha: 1, strength: 300, members: [2], dx: 0, dy: 0 });
      expect(S.animating(1000)).toBe(false);
      // And the other way: a shown one gone, the new one with its id under the lead: in at once.
      const T = new MarkerStacks();
      T.frame([g(far[0]!, 1), g(far[1]!, 1)], W, H, 0);
      const into = T.frame([g(close[0]!, 1), g(close[1]!, 2)], W, H, 16);
      expect(into.get(2)!.alpha).toBe(0);
      expect(into.get(1)).toMatchObject({ strength: 800, members: [1, 2] });
      expect(T.animating(16)).toBe(false);
      // The same generation is the same formation: it fades as before.
      const U = new MarkerStacks();
      U.frame([g(far[0]!, 1), g(far[1]!, 1)], W, H, 0);
      expect(U.frame([g(close[0]!, 1), g(close[1]!, 1)], W, H, 16).get(2)!.alpha).toBeGreaterThan(0.9);
    });

    it('after clear() the markers take their places at once again', () => {
      const S = new MarkerStacks();
      S.frame(far, W, H, 0);
      S.clear();
      expect(S.frame(close, W, H, 16).get(2)!.alpha).toBe(0);
      expect(S.animating(16)).toBe(false);
    });
  });
});

// PLAN 2.7s2: markers of two nations are never one marker. Where they face each other across a
// front at the far end of T1 (a cell is 10 px, a marker 26) their boxes stood on each other: on
// Spain's front after two weeks 9 pairs at 1800 m/px after the stacks of 2.7s1. They move apart
// by a few px.
describe('markers of two nations move apart (PLAN 2.7s2)', () => {
  const under = (r: Map<number, [number, number]>, a: StackItem, b: StackItem, w = W, h = H): number =>
    shareUnder({ x: a.x + r.get(a.id)![0], y: a.y + r.get(a.id)![1] }, { x: b.x + r.get(b.id)![0], y: b.y + r.get(b.id)![1] }, w, h);
  const far = (r: Map<number, [number, number]>): number => Math.max(...[...r.values()].map(([dx, dy]) => Math.hypot(dx, dy)));

  it('two boxes too much on each other move apart by half each, along the shorter way, to a quarter', () => {
    // Side by side, 16 px apart: under each other by 10 / 26 = 0.38.
    const [a, b] = [m(1, 7, 0, 0, 500), m(2, 8, 16, 0, 300)];
    const r = nudgeApart([a, b], W, H);
    expect(under(r, a, b)).toBeLessThanOrEqual(STACK_UNDER);
    expect(under(r, a, b)).toBeGreaterThan(0.2); // and no further than that takes
    expect(r.get(1)![0]).toBeCloseTo(-r.get(2)![0], 9);
    expect(r.get(1)![0]).toBeLessThan(0); // away from the other
    expect([r.get(1)![1], r.get(2)![1]]).toEqual([0, 0]);
    expect(far(r)).toBeLessThan(3);
    // One above the other: along y.
    const [c, d] = [m(3, 7, 0, 0, 500), m(4, 8, 2, 18, 300)];
    const v = nudgeApart([c, d], W, H);
    expect(under(v, c, d)).toBeLessThanOrEqual(STACK_UNDER);
    expect(v.get(3)![1]).toBeLessThan(0);
    expect(v.get(3)![0]).toBe(0);
  });

  it('boxes that are a quarter under each other or less stand on their formations', () => {
    const r = nudgeApart([m(1, 7, 0, 0, 500), m(2, 8, 20, 0, 300), m(3, 8, 200, 0, 300)], W, H);
    expect([...r.values()]).toEqual([[0, 0], [0, 0], [0, 0]]);
  });

  it('no box is moved further than the limit from its formation, whatever is left', () => {
    // Two on one spot, boxes so wide that a quarter would take more than the limit each way: 40 ×
    // 41 px, 15 px each along x (since PLAN 7.21c2 the limit, 10, parts boxes 26 px wide).
    const [bw, bh] = [40, 41];
    expect((bw * (1 - STACK_UNDER)) / 2).toBeGreaterThan(NUDGE_MAX_PX);
    const [a, b] = [m(1, 7, 0, 0, 500), m(2, 8, 0, 0, 300)];
    const r = nudgeApart([a, b], bw, bh);
    expect(far(r)).toBeLessThanOrEqual(NUDGE_MAX_PX + 1e-9);
    expect(under(r, a, b, bw, bh)).toBeGreaterThan(STACK_UNDER);
  });

  it('three in a row come to rest', () => {
    const row = [m(1, 7, 0, 0, 500), m(2, 8, 17, 0, 300), m(3, 7, 34, 0, 200)];
    const r = nudgeApart(row, W, H);
    expect(under(r, row[0]!, row[1]!)).toBeLessThanOrEqual(STACK_UNDER);
    expect(under(r, row[1]!, row[2]!)).toBeLessThanOrEqual(STACK_UNDER);
    expect(far(r)).toBeLessThanOrEqual(NUDGE_MAX_PX);
  });

  // (Until PLAN 2.7v a box kept its move from frame to frame while it served. That memory is
  // what never came to rest: see the last tests of this file.)
  it('where the formations stand says where the boxes stand: a box is on its formation when it need not move', () => {
    const [a, b] = [m(1, 7, 0, 0, 500), m(2, 8, 16, 0, 300)];
    expect(nudgeApart([a, b], W, H).get(1)![0]).toBeLessThan(0);
    // The other has moved off a little: under by less than a quarter. No move is needed, and none is made.
    expect(nudgeApart([a, m(2, 8, 21, 0, 300)], W, H).get(1)).toEqual([0, 0]);
    expect(nudgeApart([a, m(2, 8, 60, 0, 300)], W, H).get(1)).toEqual([0, 0]);
  });

  it('over time: a box eases to its move; a marker new among the shown stands there at once', () => {
    const S = new MarkerStacks();
    const apart = [m(1, 7, 0, 0, 500), m(2, 8, 100, 0, 300)];
    const close = [m(1, 7, 0, 0, 500), m(2, 8, 16, 0, 300)];
    expect(S.frame(apart, W, H, 0).get(1)).toMatchObject({ dx: 0, dy: 0 });
    const want = nudgeApart(close, W, H).get(1)![0];
    let last = 0;
    for (let t = 1000; t <= 1000 + NUDGE_MS; t += 16) {
      const dx = S.frame(close, W, H, t).get(1)!.dx;
      expect(dx).toBeLessThanOrEqual(last + 1e-9); // on its way, never back
      expect(last - dx).toBeLessThan(0.6); // px a frame
      last = dx;
      if (t < 1000 + NUDGE_MS) expect(S.animating(t)).toBe(true);
    }
    expect(S.frame(close, W, H, 1000 + NUDGE_MS).get(1)!.dx).toBeCloseTo(want, 9);
    expect(S.animating(1000 + NUDGE_MS + 100)).toBe(false);
    // `still` (the morph into T2): the boxes keep what they have, though it is no longer needed.
    expect(S.frame(apart, W, H, 3000, true).get(1)!.dx).toBeCloseTo(want, 9);
    // A move that is no longer needed is given up, by the same ease.
    const Z = new MarkerStacks();
    const touching = [m(1, 7, 0, 0, 500), m(2, 8, 21, 0, 300)]; // under each other by less than a quarter
    Z.frame(close, W, H, 0);
    expect(Z.frame(touching, W, H, 2000).get(1)!.dx).toBeCloseTo(want, 9); // the frame of the change: on its way
    expect(Z.frame(touching, W, H, 2000 + NUDGE_MS).get(1)!.dx).toBe(0);
    // New to the view, on another's spot: moved at once.
    const N = new MarkerStacks();
    expect(N.frame(close, W, H, 0).get(1)!.dx).toBeCloseTo(want, 9);
    expect(N.animating(0)).toBe(false);
  });
});

// PLAN 2.7v (ADR-74, third read, finding 1): the moves come to rest. `nudgeApart` started from
// the moves of the frame before, so that a box kept its move while it served. Where three
// markers are crowded beyond what NUDGE_MAX_PX can part, its result, fed back to it, went round a
// cycle; the targets changed in every frame, and the layer said for ever that it animated: a
// paused view at T1 drew every frame. Found in 29 of 324 samples of a 1938 game, none of them at
// a tick a spec looked at.
// PLAN 3.5h: a chain of boxes that the shorter way cannot part and another way can. Spain's
// front after two weeks (1938, seed 1938) at 1900 m/px: 776, 795, 754, 745 and 782 stand in a
// line that falls from left to right, each on the next. Along the shorter way every pair of
// them moved along x, the ends came to the 6 px a box may move, and three pairs were left 26 to
// 27 % under each other. Each pair apart along the line between the two is within the limit.
describe('a chain that the shorter way cannot part (PLAN 3.5h)', () => {
  // The leads within reach of each other there, in px from the corner of their bounds: [id, nation, x, y].
  const SPAIN: [number, number, number, number][] = [
    [813, 24, 133.9, 0], [753, 23, 104.5, 11.8], [811, 24, 181.5, 14.1], [815, 24, 154.5, 30.9], [760, 23, 144.2, 41.7], [744, 23, 150.3, 67.9], [799, 24, 178.7, 68.5], [742, 23, 72.1, 68.9],
    [762, 23, 129.5, 72.1], [775, 23, 19.9, 83], [767, 23, 61.8, 92.1], [747, 23, 123.6, 92.7], [791, 24, 154.5, 98.8], [781, 24, 175.1, 99.7], [785, 24, 91.9, 102.2], [779, 23, 31.2, 102.7],
    [792, 24, 68.5, 103], [786, 24, 135.7, 104.8], [812, 24, 157.8, 120.3], [788, 24, 72.1, 124.9], [749, 23, 60.9, 134.8], [783, 24, 83.3, 143.2], [745, 23, 51.5, 158], [803, 24, 144.2, 160.5],
    [777, 23, 0, 161.7], [794, 24, 92, 164.8], [754, 23, 30.9, 167.9], [782, 24, 61.8, 170.5], [795, 24, 17.7, 178], [776, 23, 10.3, 186], [804, 24, 30.9, 216.3],
  ];
  const front = SPAIN.map(([id, nation, x, y]) => m(id, nation, x, y, 100));
  /** The pairs left more than a quarter under each other, and how far the furthest box stands from its formation. */
  const parted = (items: readonly StackItem[], r: Map<number, [number, number]>): { left: string[]; over: number; far: number } => {
    const left: string[] = [];
    let over = 0;
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        const [a, b] = [items[i]!, items[j]!];
        const s = shareUnder({ x: a.x + r.get(a.id)![0], y: a.y + r.get(a.id)![1] }, { x: b.x + r.get(b.id)![0], y: b.y + r.get(b.id)![1] }, W, H);
        if (s > STACK_UNDER) {
          left.push(`${a.id} and ${b.id}: ${(s * 100).toFixed(1)}%`);
          over += s - STACK_UNDER;
        }
      }
    return { left, over, far: Math.max(...[...r.values()].map(([dx, dy]) => Math.hypot(dx, dy))) };
  };

  it("Spain's front at 1900 m/px: no pair is left more than a quarter under each other, no box further than the limit", () => {
    const got = parted(front, nudgeApart(front, W, H));
    expect(got.left).toEqual([]);
    expect(got.far).toBeLessThanOrEqual(NUDGE_MAX_PX + 1e-9);
  });

  it('boxes outside the group stand as they did: a pair the shorter way parts moves along x alone', () => {
    // 815 and 760 of the same front, and the two of the first test of PLAN 2.7s2 beside them.
    const r = nudgeApart([...front, m(1, 7, 1000, 0, 500), m(2, 8, 1016, 0, 300)], W, H);
    expect([r.get(1)![1], r.get(2)![1]]).toEqual([0, 0]);
    expect(r.get(1)![0]).toBeLessThan(0);
    const alone = nudgeApart([m(815, 24, 154.5, 30.9, 100), m(760, 23, 144.2, 41.7, 100)], W, H);
    expect(alone.get(815)![1]).toBe(0);
    expect(alone.get(815)![0]).toBeGreaterThan(0);
  });

  it('3,000 random clusters: the other way is taken only where it leaves less on each other', () => {
    const shorter = (items: readonly StackItem[]): Map<number, [number, number]> => partAlong(items, W, H, 'shorter');
    let s = 3518;
    const rnd = (): number => ((s = (s * 1664525 + 1013904223) >>> 0), s / 2 ** 32);
    const worse: string[] = [];
    let same = 0;
    let better = 0;
    let cleared = 0;
    for (let k = 0; k < 3000; k++) {
      const n = 2 + Math.floor(rnd() * 7);
      const items = Array.from({ length: n }, (_, i) => m(i + 1, 1 + Math.floor(rnd() * 3), rnd() * 70, rnd() * 60, 100));
      const was = shorter(items);
      const now = nudgeApart(items, W, H);
      const [a, b] = [parted(items, was), parted(items, now)];
      expect(b.far).toBeLessThanOrEqual(NUDGE_MAX_PX + 1e-9);
      if (b.over > a.over) worse.push(`cluster ${k}: ${a.over.toFixed(4)} → ${b.over.toFixed(4)}`);
      // What the shorter way parts stands as it did.
      if (a.left.length === 0) {
        expect(now, `cluster ${k}`).toEqual(was);
        same++;
      } else if (b.over < a.over) {
        better++;
        if (b.left.length === 0) cleared++;
      }
    }
    expect(worse.slice(0, 3)).toEqual([]);
    expect(same).toBeGreaterThan(1000);
    expect(better).toBeGreaterThan(100);
    expect(cleared).toBeGreaterThan(30);
  });
});

describe('the moves come to rest (PLAN 2.7v)', () => {
  /** Frames 16 ms apart with the same markers, as the view draws them: how many until two in a row leave nothing animating (0: never, in `max`). */
  const framesToRest = (items: readonly StackItem[], max = 400): number => {
    const S = new MarkerStacks();
    let t = 0;
    S.frame(items, W, H, t);
    for (let frames = 1, quiet = 0; frames <= max; frames++) {
      t += 16;
      S.frame(items, W, H, t);
      quiet = S.animating(t) ? 0 : quiet + 1;
      if (quiet === 2) return frames;
    }
    return 0;
  };

  it('three markers that 6 px cannot part: the layer rests', () => {
    // The reader's case: after the 40th call there had been 31 different results.
    const three = [m(1, 2, 18.57, 16.65, 300), m(2, 1, 10.4, 1.19, 500), m(3, 4, 11.66, 14.84, 400)];
    const frames = framesToRest(three);
    expect(frames).toBeGreaterThan(0);
    expect(frames).toBeLessThanOrEqual(20);
    // Where the formations stand says where the boxes stand: the same answer every time.
    expect(nudgeApart(three, W, H)).toEqual(nudgeApart(three, W, H));
  });

  it('3,000 random clusters of 2 to 8 markers of three nations: every one rests within 20 frames', () => {
    let s = 2718;
    const rnd = (): number => ((s = (s * 1664525 + 1013904223) >>> 0), s / 2 ** 32);
    const never: string[] = [];
    let slowest = 0;
    let crowded = 0;
    for (let k = 0; k < 3000; k++) {
      const n = 2 + Math.floor(rnd() * 7);
      const items = Array.from({ length: n }, (_, i) => m(i + 1, 1 + Math.floor(rnd() * 3), rnd() * 40, rnd() * 40, 100 + Math.floor(rnd() * 900)));
      const frames = framesToRest(items);
      if (frames === 0 || frames > 20) never.push(`cluster ${k}: ${items.map((i) => `(${i.x.toFixed(2)}, ${i.y.toFixed(2)}) n${i.nation}`).join(' ')}`);
      slowest = Math.max(slowest, frames);
      // Among them the case of the finding: boxes left more than a quarter on each other at the limit.
      const r = nudgeApart(items, W, H);
      if ([...r.values()].some(([dx, dy]) => Math.hypot(dx, dy) > NUDGE_MAX_PX - 1e-6)) crowded++;
    }
    expect(crowded).toBeGreaterThan(300);
    expect(never.slice(0, 3)).toEqual([]);
    expect(slowest).toBeLessThanOrEqual(20);
  });
});

// PLAN 2.7w (ADR-74, third read, finding 3): a marker that goes into a stack fades where it
// stands. A box that had been moved apart from another nation's marker lost its move in the frame
// it went into a stack: it jumped back onto its formation, up to NUDGE_MAX_PX, at full opacity,
// and faded there.
describe('a marker that goes into a stack fades where it stands (PLAN 2.7w)', () => {
  // a and b of one nation, just short of a quarter on each other; c of another nation, more than
  // half on b: b and c are moved apart. Then b's army moves 0.2 px towards a, and b is a's.
  const a = m(1, 7, 0, 0, 500);
  const c = m(3, 8, 19.6, 12, 400);
  const withB = (x: number): StackItem[] => [a, m(2, 7, x, 0, 300), c];
  /** The layer after 82 frames of the three as they first stand: b is drawn off its formation. */
  const moved = (): { S: MarkerStacks; t: number; off: [number, number] } => {
    const S = new MarkerStacks();
    let t = 0;
    let b = S.frame(withB(19.6), W, H, t).get(2)!;
    for (let k = 1; k < 82; k++) b = S.frame(withB(19.6), W, H, (t = k * 16)).get(2)!;
    expect(b.alpha).toBe(1);
    expect(Math.hypot(b.dx, b.dy)).toBeGreaterThan(4);
    expect(S.animating(t)).toBe(false);
    return { S, t, off: [b.dx, b.dy] };
  };

  it('in the frame it goes in, and in every frame of its fade, its box is where it was', () => {
    const { S, t, off } = moved();
    let alpha = 1;
    let frames = 0;
    for (let now = t + 16; now <= t + 16 + FADE_MS + 32; now += 16) {
      const f = S.frame(withB(19.4), W, H, now);
      const b = f.get(2)!;
      expect(f.get(1)!.members).toEqual([1, 2]);
      expect(b.alpha).toBeLessThanOrEqual(alpha);
      alpha = b.alpha;
      if (alpha === 0) break;
      frames++;
      expect([b.dx, b.dy], `at ${now - t} ms, opacity ${alpha.toFixed(3)}`).toEqual(off);
    }
    expect(frames).toBeGreaterThan(10);
    expect(alpha).toBe(0);
  });

  it('one that comes out again before its fade has ended moves from where it stood, by the ease', () => {
    const { S, t, off } = moved();
    let now = t;
    for (let k = 0; k < 6; k++) S.frame(withB(19.4), W, H, (now += 16));
    // b's army moves off: under a by less than STACK_HOLD. It is shown again, and c still presses on it.
    const want = nudgeApart([a, m(2, 7, 24, 0, 300), c], W, H).get(2)!;
    expect(Math.hypot(want[0], want[1])).toBeGreaterThan(3);
    let last = S.frame(withB(24), W, H, (now += 16)).get(2)!;
    expect(last.alpha).toBeGreaterThan(0.5);
    expect(last.alpha).toBeLessThan(1);
    expect([last.dx, last.dy]).toEqual(off); // the frame of the change: where it stood
    for (let k = 0; k < 30; k++) {
      const b = S.frame(withB(24), W, H, (now += 16)).get(2)!;
      expect(Math.hypot(b.dx - last.dx, b.dy - last.dy), 'a step of the ease').toBeLessThan(1.5);
      expect(b.alpha).toBeGreaterThanOrEqual(last.alpha);
      last = b;
    }
    expect(last.alpha).toBe(1);
    expect(last.dx).toBeCloseTo(want[0], 9);
    expect(last.dy).toBeCloseTo(want[1], 9);
  });

  it('armies that move at random, 40 games of 150 ticks: no box that shows moves off its formation by more than a step of the ease', () => {
    // The largest step of an ease over NUDGE_MS between two places NUDGE_MAX_PX from a formation, in a frame of 16 ms.
    const STEP = 1.5 * (16 / NUDGE_MS) * 2 * NUDGE_MAX_PX;
    let s = 31415;
    const rnd = (): number => ((s = (s * 1664525 + 1013904223) >>> 0), s / 2 ** 32);
    let wentInMoved = 0;
    let worst = 0;
    const jumps: string[] = [];
    for (let game = 0; game < 40; game++) {
      const S = new MarkerStacks();
      const at = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, nation: 7 + (i % 2), x: rnd() * 70, y: rnd() * 70, strength: 100 + Math.floor(rnd() * 900), vx: 0, vy: 0 }));
      const before = new Map<number, { alpha: number; dx: number; dy: number; lead: boolean }>();
      let now = 0;
      for (let tick = 0; tick < 150; tick++) {
        for (const a of at) {
          a.vx = (rnd() - 0.5) * 3;
          a.vy = (rnd() - 0.5) * 3;
          a.x = Math.min(70, Math.max(0, a.x + a.vx));
          a.y = Math.min(70, Math.max(0, a.y + a.vy));
        }
        for (let f = 0; f < 6; f++, now += 16) {
          const got = S.frame(at, W, H, now);
          for (const a of at) {
            const g = got.get(a.id)!;
            const b = before.get(a.id);
            const lead = g.members.length > 0;
            if (b && b.alpha > 0 && g.alpha > 0) {
              const step = Math.hypot(g.dx - b.dx, g.dy - b.dy);
              worst = Math.max(worst, step);
              if (step > STEP + 1e-9) jumps.push(`game ${game}, tick ${tick}, marker ${a.id}: ${step.toFixed(2)} px at opacity ${g.alpha.toFixed(2)}`);
              if (b.lead && !lead && Math.hypot(b.dx, b.dy) > 1) wentInMoved++;
            }
            before.set(a.id, { alpha: g.alpha, dx: g.dx, dy: g.dy, lead });
          }
        }
      }
    }
    // The case is among them, many times: a box that stood off its formation goes into a stack.
    expect(wentInMoved).toBeGreaterThan(50);
    expect(jumps.slice(0, 3)).toEqual([]);
    expect(worst).toBeLessThanOrEqual(STEP + 1e-9);
  });

  it('one whose fade has ended keeps nothing: when it comes out later it stands where it should at once', () => {
    const { S, t } = moved();
    let now = t;
    for (let k = 0; k < 40; k++) S.frame(withB(19.4), W, H, (now += 16));
    expect(S.frame(withB(19.4), W, H, (now += 16)).get(2)!.alpha).toBe(0);
    // c has gone off meanwhile: nothing presses on b where it comes out.
    const b = S.frame([a, m(2, 7, 24, 0, 300), m(4, 8, 24, 80, 400)], W, H, now + 16).get(2)!;
    expect(b.alpha).toBeLessThan(0.1);
    expect([b.dx, b.dy]).toEqual([0, 0]);
  });
});

// PLAN 2.7z (ADR-74, fourth read, finding 1): on the way back from T2 the markers stand where
// they will rest. At T2 no markers are drawn and the layer forgets its moves (`clear`). On the way
// back the boxes do not move while they grow (`still`), and `still` took each box's place from
// the moves in hand: there were none, so every box stood on its formation for the whole morph,
// markers of two nations on each other, and they eased apart when it ended.
describe('back from T2: a cleared layer drawn still (PLAN 2.7z)', () => {
  // 1 and 2, of two nations, 16 px apart: at rest they are parted. 3 stands alone.
  const items = [m(1, 7, 0, 0, 500), m(2, 8, 16, 0, 300), m(3, 9, 5, 60, 400)];

  it('each lead stands, from the first frame, where it will rest; nothing moves when the morph ends', () => {
    const want = nudgeApart(items, W, H);
    expect(Math.abs(want.get(1)![0])).toBeGreaterThan(1);
    expect(want.get(3)).toEqual([0, 0]);
    const S = new MarkerStacks();
    S.frame(items, W, H, 0); // T1, at rest
    S.clear(); // T2: no markers are drawn
    let t = 1000;
    // The way back: 470 ms of the morph, the boxes growing about their places.
    for (; t < 1470; t += 16) {
      const f = S.frame(items, W, H, t, true);
      for (const it of items) expect([f.get(it.id)!.dx, f.get(it.id)!.dy], `marker ${it.id} at ${t - 1000} ms of the morph`).toEqual(want.get(it.id));
      expect(S.animating(t)).toBe(false);
    }
    // The morph over: they are where they were, and nothing is on its way.
    for (; t < 1470 + 200; t += 16) {
      const f = S.frame(items, W, H, t);
      for (const it of items) expect([f.get(it.id)!.dx, f.get(it.id)!.dy], `marker ${it.id}, ${t - 1470} ms after the morph`).toEqual(want.get(it.id));
      expect(S.animating(t)).toBe(false);
    }
  });

  it('on the way into T2 the boxes keep the moves they have, as before; one that is new among them takes its place', () => {
    const S = new MarkerStacks();
    const had = S.frame(items, W, H, 0);
    const [dx1, dx2] = [had.get(1)!.dx, had.get(2)!.dx];
    // The armies part while the boxes shrink: no move is needed any more, and none is given up.
    const apart = [m(1, 7, 0, 0, 500), m(2, 8, 40, 0, 300), m(3, 9, 5, 60, 400)];
    let f = S.frame(apart, W, H, 100, true);
    expect([f.get(1)!.dx, f.get(2)!.dx]).toEqual([dx1, dx2]);
    // A marker that was not there (a formation made meanwhile), on marker 3: it has no move to keep.
    const more = [...apart, m(4, 7, 21, 60, 200)];
    f = S.frame(more, W, H, 116, true);
    expect([f.get(4)!.dx, f.get(4)!.dy]).toEqual(nudgeApart(more, W, H).get(4));
    expect([f.get(1)!.dx, f.get(2)!.dx]).toEqual([dx1, dx2]);
  });
});

// ROADMAP R125 (ADR-1110, ADR-1113, the user's decisions; critic runs 73 to 75, R73-N5): the view's markers are
// stacked and parted by a tighter rule than the quarter, at every zoom of T1. On the front of Japan and China at 1,800 m/px 47 pairs of 71 markers were on
// one another.
describe("the view's rule (ROADMAP R125)", () => {
  const under = (r: Map<number, [number, number]>, a: StackItem, b: StackItem): number =>
    shareUnder({ x: a.x + r.get(a.id)![0], y: a.y + r.get(a.id)![1] }, { x: b.x + r.get(b.id)![0], y: b.y + r.get(b.id)![1] }, W, H);
  const far = (r: Map<number, [number, number]>): number => Math.max(...[...r.values()].map(([dx, dy]) => Math.hypot(dx, dy)));

  it('is tighter than the quarter, which stands as what the functions take when given none', () => {
    expect(STACK_RULE).toEqual({ under: STACK_UNDER, hold: STACK_HOLD, partOver: STACK_UNDER, partTo: 0.24, nudgeMax: NUDGE_MAX_PX });
    // A marker in a stack stays longer than one goes in, by either rule.
    expect(STACK_RULE_TIGHT.hold).toBeLessThan(STACK_RULE_TIGHT.under);
    expect(STACK_RULE_TIGHT.nudgeMax).toBeGreaterThan(NUDGE_MAX_PX);
  });

  it("a marker a twentieth under its nation's goes into it, and stays while any of it is under", () => {
    const at = (dx: number, held: boolean, rule = STACK_RULE_TIGHT): number[] => shown(stackMarkers([m(1, 7, 0, 0, 500), m(2, 7, dx, 0, 300)], W, H, (id) => held && id === 2, rule));
    // 24.7 px apart: a twentieth under. By the quarter two markers, by the far rule one.
    expect(shareUnder({ x: 0, y: 0 }, { x: 24.7, y: 0 }, W, H)).toBeCloseTo(0.05, 12);
    expect(at(24.7, false, STACK_RULE)).toEqual([1, 2]);
    expect(at(24.7, false)).toEqual([1]);
    // A hundredth under: not in; in a stack already, it stays; clear of it, it comes out.
    expect(at(25.74, false)).toEqual([1, 2]);
    expect(at(25.74, true)).toEqual([1]);
    expect(at(26, true)).toEqual([1, 2]);
    // Two nations' are never one marker.
    expect(shown(stackMarkers([m(1, 7, 0, 0, 500), m(2, 8, 3, 0, 300)], W, H, () => false, STACK_RULE_TIGHT))).toEqual([1, 2]);
  });

  it("two nations' boxes are parted to nothing, each no further than the rule's 13 px", () => {
    // 6 px apart: 20 px to part, 10 each. The quarter's 8 px could not.
    const [a, b] = [m(1, 7, 0, 0, 500), m(2, 8, 6, 0, 300)];
    const r = nudgeApart([a, b], W, H, STACK_RULE_TIGHT);
    expect(under(r, a, b)).toBeLessThanOrEqual(STACK_RULE_TIGHT.partOver);
    expect(r.get(1)![0]).toBeCloseTo(-10, 6);
    expect(r.get(2)![0]).toBeCloseTo(10, 6);
    // A fifth under: left by the quarter, parted by the far rule.
    const [c, d] = [m(1, 7, 0, 0, 500), m(2, 8, 20.8, 0, 300)];
    expect(nudgeApart([c, d], W, H).get(1)).toEqual([0, 0]);
    expect(under(nudgeApart([c, d], W, H, STACK_RULE_TIGHT), c, d)).toBeLessThanOrEqual(STACK_RULE_TIGHT.partOver);
    // On one spot: 13 px each is all they get, and they are left on each other.
    const [e, f] = [m(1, 7, 0, 0, 500), m(2, 8, 0, 0, 300)];
    const s = nudgeApart([e, f], W, H, STACK_RULE_TIGHT);
    expect(far(s)).toBeLessThanOrEqual(STACK_RULE_TIGHT.nudgeMax + 1e-9);
  });

  it('2,000 random clusters: no box further than 13 px, the same markers the same moves, never more on each other than by the quarter', () => {
    let s = 1250;
    const rnd = (): number => ((s = (s * 1664525 + 1013904223) >>> 0), s / 2 ** 32);
    const pairsOn = (items: readonly StackItem[], r: Map<number, [number, number]>): number => {
      let n = 0;
      for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (under(r, items[i]!, items[j]!) > 0.001) n++;
      return n;
    };
    let quarter = 0;
    let tight = 0;
    for (let k = 0; k < 2000; k++) {
      const n = 2 + Math.floor(rnd() * 7);
      const items = Array.from({ length: n }, (_, i) => m(i + 1, 1 + i, rnd() * 110, rnd() * 100, 100));
      const r = nudgeApart(items, W, H, STACK_RULE_TIGHT);
      expect(far(r), `cluster ${k}`).toBeLessThanOrEqual(STACK_RULE_TIGHT.nudgeMax + 1e-9);
      expect(nudgeApart(items, W, H, STACK_RULE_TIGHT), `cluster ${k}`).toEqual(r);
      quarter += pairsOn(items, nudgeApart(items, W, H));
      tight += pairsOn(items, r);
    }
    // Pairs with anything of one under the other: under a third of what the quarter leaves.
    expect(tight).toBeLessThan(quarter / 3);
  });

  it('a change of the rule is a fade and an eased move, not a jump', () => {
    const stacks = new MarkerStacks();
    // One nation's two a tenth under each other, and another's box a fifth under the first.
    const items = [m(1, 7, 0, 0, 500), m(2, 7, 23.4, 0, 300), m(3, 8, 0, 23.2, 400)];
    const near = stacks.frame(items, W, H, 0, false, STACK_RULE);
    expect([near.get(1)!.alpha, near.get(2)!.alpha, near.get(3)!.alpha]).toEqual([1, 1, 1]);
    expect([near.get(1)!.dy, near.get(3)!.dy]).toEqual([0, 0]);
    // The rule changes: the second fades into the first, the third's box eases away.
    const first = stacks.frame(items, W, H, 1000, false, STACK_RULE_TIGHT);
    expect(first.get(2)!.alpha).toBe(1);
    expect(first.get(3)!.dy).toBe(0);
    expect(stacks.animating(1000)).toBe(true);
    const mid = stacks.frame(items, W, H, 1000 + NUDGE_MS / 2, false, STACK_RULE_TIGHT);
    expect(mid.get(3)!.dy).toBeGreaterThan(0);
    const rest = stacks.frame(items, W, H, 1000 + FADE_MS + NUDGE_MS + 1, false, STACK_RULE_TIGHT);
    expect(rest.get(2)!.alpha).toBe(0);
    expect(rest.get(1)!.members).toEqual([1, 2]);
    expect(rest.get(3)!.dy - rest.get(1)!.dy).toBeGreaterThanOrEqual(H - 23.2 - 1e-6);
    expect(mid.get(3)!.dy).toBeLessThan(rest.get(3)!.dy);
    expect(stacks.animating(1000 + FADE_MS + NUDGE_MS + 1)).toBe(false);
  });
});

// ADR-1245: stacking and parting were most of a frame at T1, and a pinch changes both in every frame.
describe('marker stacks through a pinch (ADR-1245)', () => {
  const W = 40;
  const H = 30;
  const at = (k: number): StackItem[] => [
    { id: 1, nation: 1, x: 100 * k, y: 100 * k, strength: 9000 },
    { id: 2, nation: 1, x: 104 * k, y: 101 * k, strength: 5000 },
    { id: 3, nation: 2, x: 300 * k, y: 100 * k, strength: 7000 },
  ];
  it('keeps the stacks and places of the frame before until the fingers lift, then stacks again', () => {
    const M = new MarkerStacks();
    const first = M.frame(at(1), W, H, 0);
    expect(first.get(2)!.alpha).toBeLessThan(1);
    expect(first.get(1)!.members).toEqual([1, 2]);
    // Zoomed in twelve times: 2 stands 48 px from 1, clear of it, and would come out; held, it stays in its stack, 1 shows both.
    const held = M.frame(at(12), W, H, 16, false, STACK_RULE, true);
    expect(held.get(1)!.members).toEqual([1, 2]);
    expect(held.get(1)!.strength).toBe(14000);
    expect([held.get(1)!.dx, held.get(1)!.dy]).toEqual([first.get(1)!.dx, first.get(1)!.dy]);
    // Lifted: stacked as the zoom has it.
    const after = M.frame(at(12), W, H, 32);
    expect(after.get(1)!.members).toEqual([1]);
    expect(after.get(1)!.strength).toBe(9000);
  });
  it('a marker new to the view, or whose lead has gone, is shown alone', () => {
    const last = stackMarkers(at(1), W, H);
    const items = [...at(1).slice(1), { id: 4, nation: 2, x: 0, y: 0, strength: 1 }];
    const h = heldStacks(items, last);
    expect(h.get(2)).toEqual({ into: null, total: 5000, members: [2] });
    expect(h.get(4)).toEqual({ into: null, total: 1, members: [4] });
    expect(h.get(3)).toEqual({ into: null, total: 7000, members: [3] });
  });
});

// ROADMAP R514, ADR-1484: at speed 3 the page draws five frames a snapshot, and each stacked and parted the same markers again.
describe('the stacks are made once for the markers they are made of (R514)', () => {
  /** Armies of four nations about three places, as they stand on a front; each hour some march a little and some lose men. */
  const world = (seed: number): { items: StackItem[]; hour: () => void } => {
    let s = seed;
    const rnd = (): number => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const items = Array.from({ length: 90 }, (_, i): StackItem => ({ id: i + 1, nation: 1 + (i % 4), x: 200 * (i % 3) + 90 * rnd(), y: 80 * rnd(), strength: 1000 + Math.floor(9000 * rnd()), generation: 1 }));
    return {
      items,
      hour: () => {
        for (const it of items) {
          if (rnd() < 0.2) it.x += 3 * rnd() - 1.5;
          if (rnd() < 0.2) it.y += 3 * rnd() - 1.5;
          if (rnd() < 0.1) it.strength -= 10;
        }
      },
    };
  };
  const plain = (r: ReadonlyMap<number, { alpha: number; strength: number; members: number[]; dx: number; dy: number }>): unknown[] => [...r].map(([id, v]) => [id, v.alpha, v.strength, [...v.members], v.dx, v.dy]);

  it('a frame of the same markers stacks and parts nothing, and at rest is the frame before it', () => {
    const S = new MarkerStacks();
    const { items, hour } = world(5);
    S.frame(items, W, H, 0, false, STACK_RULE_TIGHT);
    expect([S.stacked, S.partings]).toEqual([1, 1]);
    const first = S.frame(items.map((it) => ({ ...it })), W, H, 1000, false, STACK_RULE_TIGHT);
    for (let k = 1; k < 60; k++) expect(S.frame(items.map((it) => ({ ...it })), W, H, 1000 + 16 * k, false, STACK_RULE_TIGHT)).toBe(first);
    expect([S.stacked, S.partings]).toEqual([1, 1]);
    // A snapshot: once more, and no more than once, though the boxes ease to their places for some frames.
    hour();
    for (let k = 0; k < 60; k++) S.frame(items, W, H, 3000 + 16 * k, false, STACK_RULE_TIGHT);
    expect([S.stacked, S.partings]).toEqual([2, 2]);
    expect(S.frame(items, W, H, 4000, false, STACK_RULE_TIGHT)).not.toBe(first);
  });

  it('each thing the stacks are made of makes them anew: a place, men, a nation, another formation with its number, one more, the box, the rule', () => {
    const S = new MarkerStacks();
    const { items } = world(6);
    let now = 0;
    const made = (w = W, h = H, rule = STACK_RULE_TIGHT): number => {
      const was = S.stacked;
      S.frame(items, w, h, (now += 1000), false, rule);
      S.frame(items, w, h, (now += 16), false, rule);
      return S.stacked - was;
    };
    expect(made()).toBe(1);
    expect(made()).toBe(0);
    const changes: [string, () => void][] = [
      ['x', () => void (items[3]!.x += 0.5)],
      ['y', () => void (items[4]!.y -= 0.5)],
      ['its men', () => void (items[5]!.strength -= 1)],
      ['its nation', () => void (items[6]!.nation = 9)],
      ['another formation', () => void (items[7]!.generation = 2)],
      ['its number', () => void (items[8]!.id = 500)],
      ['one less', () => void items.pop()],
      ['one more', () => void items.push({ id: 700, nation: 2, x: 5, y: 5, strength: 400, generation: 1 })],
    ];
    for (const [what, change] of changes) {
      change();
      expect(made(), what).toBe(1);
    }
    expect(made(W + 1), 'the box').toBe(1);
    expect(made(W + 1, H + 1), 'its height').toBe(1);
    expect(made(W, H, STACK_RULE), 'the rule').toBe(1);
  });

  it('cleared at rest, the markers are taken in anew: a change after that is a fade, as of any markers in view', () => {
    const S = new MarkerStacks();
    const apart = [m(1, 7, 0, 0, 500), m(2, 7, 60, 0, 300)];
    const on = [m(1, 7, 0, 0, 500), m(2, 7, 5, 0, 300)];
    S.frame(apart, W, H, 0);
    S.frame(apart, W, H, 1000);
    S.clear();
    S.frame(apart, W, H, 1016);
    expect(S.stacked).toBe(2);
    expect(S.frame(on, W, H, 1032).get(2)!.alpha).toBe(1);
    expect(S.frame(on, W, H, 1032 + FADE_MS / 2).get(2)!.alpha).toBeCloseTo(0.5, 6);
  });

  it('frame by frame it gives what stacking anew in each gives, through marches, zooms, pinches, the morph and a clock that runs back', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { items, hour } = world(seed);
      const S = new MarkerStacks();
      // The same, made to forget before every frame what its stacks were made of.
      const A = new MarkerStacks();
      const forget = (): void => void Object.assign(A, { ofCount: -1, rest: null, parted: false });
      let zoom = 1;
      // (The browser's clock of a frame can be before that of a draw asked for between two: now and then it runs back.)
      for (let k = 0, now = 0; k < 600; k++, now += k % 70 === 69 ? -60 - 3 * k : k % 35 === 15 ? -24 : 16) {
        if (k % 5 === 0) hour();
        if (k % 90 > 80) zoom *= k % 180 > 90 ? 1.05 : 1 / 1.05;
        const pinch = k % 150 > 140;
        const still = k % 210 > 190 && k % 210 < 208;
        const at = items.map((it) => ({ ...it, x: it.x * zoom, y: it.y * zoom }));
        forget();
        expect(plain(S.frame(at, W, H, now, still, STACK_RULE_TIGHT, pinch)), `seed ${seed}, frame ${k}`).toEqual(plain(A.frame(at, W, H, now, still, STACK_RULE_TIGHT, pinch)));
      }
      expect(S.stacked).toBeLessThan(A.stacked / 2);
    }
  });

  it('a clock that runs back, as a draw between two frames makes it, finds a fade where that clock has it, and not at rest', () => {
    const apart = [m(1, 7, 0, 0, 500), m(2, 7, 60, 0, 300)];
    const on = [m(1, 7, 0, 0, 500), m(2, 7, 5, 0, 300)];
    const faded = (times: number[]): number[] => {
      const S = new MarkerStacks();
      S.frame(apart, W, H, 0);
      return times.map((now) => S.frame(on, W, H, now).get(2)!.alpha);
    };
    // At rest at 2,000; then back in the middle of the fade that began at 1,000.
    expect(faded([1000, 2000, 1000 + FADE_MS / 2])).toEqual([1, 0, 0.5]);
    // Back before its start, where it counts as done; then in its middle.
    expect(faded([1000, 990, 1000 + FADE_MS / 2])).toEqual([1, 0, 0.5]);
  });

  it('after a pinch the markers are stacked for the zoom it ended at, though they are the pinch\'s last', () => {
    const S = new MarkerStacks();
    const wide = [m(1, 7, 0, 0, 500), m(2, 7, 5, 0, 300)];
    const near = [m(1, 7, 0, 0, 500), m(2, 7, 60, 0, 300)];
    S.frame(wide, W, H, 0);
    expect(S.frame(near, W, H, 1000, false, STACK_RULE, true).get(1)!.members).toEqual([1, 2]);
    expect(S.frame(near, W, H, 1016, false, STACK_RULE, true).get(1)!.members).toEqual([1, 2]);
    expect(S.frame(near, W, H, 1032).get(1)!.members).toEqual([1]);
  });
});
