import { describe, expect, it } from 'vitest';
import { fingerKeepsBox, SUBSCRIPTION_PAD, subscriptionHolds, TOUCH_SUBSCRIPTION_PAD, viewSubscription } from '../../src/app/subscription';
import { maxScale, type Camera } from '../../src/render/camera';
import { SCENARIO_GEOMETRY } from '../../src/shared/scenarios';

// PLAN 2.7n2 (ADR-74, second read, finding 1): when the view asks the worker again.
//
// The worker sends the elements of the box it was last told. The view told it again when its
// box, rounded to quarter cells, had changed. A quarter cell is 41 px at 120 m/px and 4,892 px at
// 1 m/px, two and a half screens: at the closest zooms a pan onto a division left the worker
// with a box that did not hold it, and the view with no figures.

const GEO = SCENARIO_GEOMETRY['1938'];
const KM = GEO.kmPerCell;
const VIEWS = [[1280, 720], [1920, 1080], [900, 1400]] as const;

let seed = 2718;
const rnd = (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

/** Whether the view of `cam` lies inside `bbox`. */
function inside(cam: Camera, vw: number, vh: number, bbox: readonly number[]): boolean {
  const hw = vw / 2 / cam.scale;
  const hh = vh / 2 / cam.scale;
  return cam.cx - hw >= bbox[0]! && cam.cy - hh >= bbox[1]! && cam.cx + hw <= bbox[2]! && cam.cy + hh <= bbox[3]!;
}

describe('the view subscription (PLAN 2.7n2)', () => {
  it('is the view padded by a quarter, with the tier of the zoom', () => {
    const { sub } = viewSubscription({ cx: 1000, cy: 400, scale: 100 }, 1280, 720, KM);
    expect(sub.bbox).toEqual([1000 - 6.4 * SUBSCRIPTION_PAD, 400 - 3.6 * SUBSCRIPTION_PAD, 1000 + 6.4 * SUBSCRIPTION_PAD, 400 + 3.6 * SUBSCRIPTION_PAD]);
    expect(sub.tier).toBe(2); // 196 m/px
    expect(sub.wantsElements).toBe(true);
    expect(viewSubscription({ cx: 1000, cy: 400, scale: 1 }, 1280, 720, KM).sub).toMatchObject({ tier: 0, wantsElements: false });
    // From T1 the view is sent elements, which its markers show (PLAN 7.21c1): 900 and 2,000 m/px.
    expect(viewSubscription({ cx: 1000, cy: 400, scale: (KM * 1000) / 900 }, 1280, 720, KM).sub).toMatchObject({ tier: 1, wantsElements: true });
    expect(viewSubscription({ cx: 1000, cy: 400, scale: (KM * 1000) / 2000 }, 1280, 720, KM).sub).toMatchObject({ tier: 1, wantsElements: true });
  });

  it('two cameras with one key: the view of each is inside the box of the other, at every zoom', () => {
    const outside: string[] = [];
    let same = 0;
    let pairs = 0;
    // From the whole world in view (0.35 px per cell) to 1 m/px, half a level apart.
    for (let scale = 0.35; scale <= maxScale(GEO); scale = Math.min(scale * Math.SQRT2, scale === maxScale(GEO) ? Infinity : maxScale(GEO))) {
      for (const [vw, vh] of VIEWS) {
        for (let i = 0; i < 400; i++) {
          const a: Camera = { cx: rnd() * GEO.w, cy: rnd() * GEO.h, scale };
          // A second camera: in half the pairs up to half a padded box away at a zoom up to 5%
          // off (with a step of a quarter cell these had one key at the closest zooms), in the
          // other half a few px away at the same zoom (these have one key at any step).
          const far = i % 2 === 0;
          const reach = ((far ? Math.max(vw, vh) : Math.min(vw, vh) / 20) / 2 / scale) * SUBSCRIPTION_PAD;
          const b: Camera = { cx: a.cx + (rnd() - 0.5) * reach, cy: a.cy + (rnd() - 0.5) * reach, scale: far ? scale * (0.95 + rnd() * 0.1) : scale };
          const sa = viewSubscription(a, vw, vh, KM);
          const sb = viewSubscription(b, vw, vh, KM);
          pairs++;
          if (sa.key !== sb.key) continue;
          same++;
          if (!inside(b, vw, vh, sa.sub.bbox)) outside.push(`${vw}×${vh} at ${((KM * 1000) / scale).toFixed(1)} m/px: the camera moved ${((b.cx - a.cx) * scale).toFixed(0)}, ${((b.cy - a.cy) * scale).toFixed(0)} px with no new key`);
        }
      }
    }
    // The pairs are not all apart: there are cameras with one key to test.
    expect(same).toBeGreaterThan(pairs / 10);
    expect(outside.length, `${outside.length} of ${same} pairs with one key; the first: ${outside[0]}`).toBe(0);
  });

  it('a pan of a quarter of the view asks again, from the world view down to 1 m/px', () => {
    for (const mPerPx of [20_000, 5000, 1000, 300, 120, 30, 10, 3, 1]) {
      const scale = (KM * 1000) / mPerPx;
      for (const [vw, vh] of VIEWS) {
        const a: Camera = { cx: 1100.3, cy: 288.7, scale };
        const key = viewSubscription(a, vw, vh, KM).key;
        expect(viewSubscription({ ...a, cx: a.cx + vw / 4 / scale }, vw, vh, KM).key, `${vw}×${vh} at ${mPerPx} m/px, a quarter of the width`).not.toBe(key);
        expect(viewSubscription({ ...a, cy: a.cy + vh / 4 / scale }, vw, vh, KM).key, `${vw}×${vh} at ${mPerPx} m/px, a quarter of the height`).not.toBe(key);
      }
    }
  });

  it('and a pan of a few pixels does not', () => {
    // Not at every place (a step's edge is somewhere), but for most cameras.
    let again = 0;
    let n = 0;
    for (const mPerPx of [5000, 300, 30, 1]) {
      const scale = (KM * 1000) / mPerPx;
      for (let i = 0; i < 200; i++, n++) {
        const a: Camera = { cx: rnd() * GEO.w, cy: rnd() * GEO.h, scale };
        if (viewSubscription({ ...a, cx: a.cx + 2 / scale }, 1280, 720, KM).key !== viewSubscription(a, 1280, 720, KM).key) again++;
      }
    }
    expect(again).toBeLessThan(n / 4);
  });
});

// ADR-1251: the first split second of a pan or a pinch on a phone stuttered. A new box went to the worker each time
// the camera had moved a few px, a tenth of a second from a gesture's first frame, and its snapshot was taken in under
// the fingers. A touch screen's box is the view and half of it more each way, and a finger keeps the box it found
// while the box holds what a desk's view would ask for.
describe("a finger's box (ADR-1251)", () => {
  const PHONE = [390, 844] as const;

  it("a touch screen's box is the view and half of it more each way", () => {
    const { sub } = viewSubscription({ cx: 1000, cy: 400, scale: 100 }, ...PHONE, KM, TOUCH_SUBSCRIPTION_PAD);
    expect(sub.bbox).toEqual([1000 - 1.95 * 2, 400 - 4.22 * 2, 1000 + 1.95 * 2, 400 + 4.22 * 2]);
    expect(sub.tier).toBe(2);
  });

  it('keeps the box through a pan of a third of the view each way, and not of half of it, at every tier', () => {
    for (const mPerPx of [20_000, 5000, 1000, 400, 120, 10, 1]) {
      const scale = (KM * 1000) / mPerPx;
      const cam: Camera = { cx: 1100.3, cy: 288.7, scale };
      const { sub } = viewSubscription(cam, ...PHONE, KM, TOUCH_SUBSCRIPTION_PAD);
      for (const [fx, fy] of [[1 / 3, 0], [-1 / 3, 0], [0, 1 / 3], [0, -1 / 3], [0.3, -0.3]] as const) {
        const moved = { ...cam, cx: cam.cx + (fx * PHONE[0]) / scale, cy: cam.cy + (fy * PHONE[1]) / scale };
        expect(subscriptionHolds(sub, moved, ...PHONE, KM), `${mPerPx} m/px, a pan of ${fx}, ${fy} of the view`).toBe(true);
      }
      for (const [fx, fy] of [[1 / 2, 0], [0, -1 / 2]] as const) {
        const moved = { ...cam, cx: cam.cx + (fx * PHONE[0]) / scale, cy: cam.cy + (fy * PHONE[1]) / scale };
        expect(subscriptionHolds(sub, moved, ...PHONE, KM), `${mPerPx} m/px, a pan of ${fx}, ${fy} of the view`).toBe(false);
      }
    }
  });

  it('while it holds the view padded as a desk asks: what the worker sends holds the view, with room for the next frames', () => {
    for (let i = 0; i < 2000; i++) {
      const scale = 0.5 * 2 ** (rnd() * 12);
      const a: Camera = { cx: rnd() * GEO.w, cy: rnd() * GEO.h, scale };
      const { sub } = viewSubscription(a, ...PHONE, KM, TOUCH_SUBSCRIPTION_PAD);
      const b: Camera = { cx: a.cx + ((rnd() - 0.5) * PHONE[0]) / scale, cy: a.cy + ((rnd() - 0.5) * PHONE[1]) / scale, scale: scale * (0.7 + rnd() * 0.6) };
      if (!subscriptionHolds(sub, b, ...PHONE, KM)) continue;
      const desk = viewSubscription(b, ...PHONE, KM, SUBSCRIPTION_PAD).sub.bbox;
      expect(desk[0]).toBeGreaterThanOrEqual(sub.bbox[0]);
      expect(desk[1]).toBeGreaterThanOrEqual(sub.bbox[1]);
      expect(desk[2]).toBeLessThanOrEqual(sub.bbox[2]);
      expect(desk[3]).toBeLessThanOrEqual(sub.bbox[3]);
    }
  });

  it('a zoom in within the tier keeps it, a zoom out of the box or to another tier does not', () => {
    const scale = (KM * 1000) / 1500; // T1
    const cam: Camera = { cx: 1100.3, cy: 288.7, scale };
    const { sub } = viewSubscription(cam, ...PHONE, KM, TOUCH_SUBSCRIPTION_PAD);
    expect(sub.tier).toBe(1);
    expect(subscriptionHolds(sub, { ...cam, scale: (KM * 1000) / 500 }, ...PHONE, KM)).toBe(true);
    expect(subscriptionHolds(sub, { ...cam, scale: (KM * 1000) / 1900 }, ...PHONE, KM)).toBe(true);
    // Out to 2,500 m/px: T0.
    expect(subscriptionHolds(sub, { ...cam, scale: (KM * 1000) / 2500 }, ...PHONE, KM)).toBe(false);
    // In to 400 m/px: T1.5, whose elements the worker sends otherwise.
    expect(subscriptionHolds(sub, { ...cam, scale: (KM * 1000) / 400 }, ...PHONE, KM)).toBe(false);
    // Within T0, out to twice the view: the box no longer holds it.
    const far: Camera = { ...cam, scale: (KM * 1000) / 5000 };
    const t0 = viewSubscription(far, ...PHONE, KM, TOUCH_SUBSCRIPTION_PAD).sub;
    expect(subscriptionHolds(t0, { ...far, scale: far.scale / 1.5 }, ...PHONE, KM)).toBe(true);
    expect(subscriptionHolds(t0, { ...far, scale: far.scale / 2 }, ...PHONE, KM)).toBe(false);
  });

  it('across the seam of a map that loops, the nearer way round', () => {
    const scale = (KM * 1000) / 1000;
    const cam: Camera = { cx: GEO.w - 0.5, cy: 288.7, scale };
    const { sub } = viewSubscription(cam, ...PHONE, KM, TOUCH_SUBSCRIPTION_PAD);
    const over = { ...cam, cx: 0.5 };
    expect(subscriptionHolds(sub, over, ...PHONE, KM, GEO.w)).toBe(true);
    expect(subscriptionHolds(sub, over, ...PHONE, KM)).toBe(false);
  });
});

// ADR-1252: at far zoom a pan or a zoom out was still slow on a phone. At T0 the box asks for no elements and no fire, but
// a zoom out outgrew it every half a level and a pan crossed it in a few strokes, and each new box brought a snapshot
// under the fingers. A finger at T0 keeps the box it found while the zoom stays at T0.
describe('a finger at T0 (ADR-1252)', () => {
  const PHONE = [390, 844] as const;
  const at = (mPerPx: number): Camera => ({ cx: 1100.3, cy: 288.7, scale: (KM * 1000) / mPerPx });

  it('keeps the box through any pan and zoom that stay at T0', () => {
    const cam = at(2500);
    const { sub } = viewSubscription(cam, ...PHONE, KM, TOUCH_SUBSCRIPTION_PAD);
    expect(sub.tier).toBe(0);
    expect(sub.wantsElements).toBe(false);
    for (const mPerPx of [2100, 2500, 5000, 20_000, 40_000]) {
      for (const dx of [0, 0.5, 3, -7]) {
        const to = at(mPerPx);
        const moved: Camera = { ...to, cx: cam.cx + (dx * PHONE[0]) / to.scale };
        expect(fingerKeepsBox(sub, moved, ...PHONE, KM, GEO.w), `${mPerPx} m/px, a pan of ${dx} views`).toBe(true);
      }
    }
    // Where `subscriptionHolds` alone let it go: out to twice the view.
    expect(subscriptionHolds(sub, at(5000), ...PHONE, KM)).toBe(false);
  });

  it('a zoom in to T1 asks again: its markers want the elements', () => {
    const { sub } = viewSubscription(at(5000), ...PHONE, KM, TOUCH_SUBSCRIPTION_PAD);
    expect(fingerKeepsBox(sub, at(1900), ...PHONE, KM)).toBe(false);
    expect(fingerKeepsBox(sub, at(2000), ...PHONE, KM)).toBe(false);
  });

  it('above T0 it is `subscriptionHolds`', () => {
    for (let i = 0; i < 1000; i++) {
      const scale = (KM * 1000) / (10 + rnd() * 1900);
      const a: Camera = { cx: rnd() * GEO.w, cy: rnd() * GEO.h, scale };
      const { sub } = viewSubscription(a, ...PHONE, KM, TOUCH_SUBSCRIPTION_PAD);
      const b: Camera = { cx: a.cx + ((rnd() - 0.5) * PHONE[0]) / scale, cy: a.cy + ((rnd() - 0.5) * PHONE[1]) / scale, scale: scale * (0.7 + rnd() * 0.6) };
      expect(fingerKeepsBox(sub, b, ...PHONE, KM, GEO.w)).toBe(subscriptionHolds(sub, b, ...PHONE, KM, GEO.w));
    }
  });
});
