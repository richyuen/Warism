import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALL_R } from '../../src/render/units/ballShader';
import { Ball2dCache, counterPhases, drawBall2dCached, PHASES, type Ball2d } from '../../src/render/units/ball2d';
import { AT_REST, drawMarkers, MARKER_BALLS, type MarkerInput } from '../../src/render/units/markers';

// PLAN 7.181: a countryball on the overlay drawn once and copied. Node has no canvas: a stub
// OffscreenCanvas whose context takes every call and keeps its transform.

const made: { w: number; h: number; transform: number[] }[] = [];

function stubContext(into?: { transform: number[] }): Record<string, unknown> {
  const own: Record<string, unknown> = {
    setTransform: (...t: number[]) => {
      if (into) into.transform = t;
    },
  };
  return new Proxy(own, {
    get: (t, k) => (k in t ? t[k as string] : k === 'createRadialGradient' ? () => ({ addColorStop: () => {} }) : () => {}),
    set: (t, k, v) => ((t[k as string] = v), true),
  });
}

beforeEach(() => {
  made.length = 0;
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      private readonly rec: { w: number; h: number; transform: number[] };
      constructor(w: number, h: number) {
        this.rec = { w, h, transform: [] };
        made.push(this.rec);
      }
      getContext(): unknown {
        return stubContext(this.rec);
      }
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

const flagA = {} as CanvasImageSource;
const flagB = {} as CanvasImageSource;
const ball = (flag: CanvasImageSource | null): Ball2d => ({ flag, tint: '#123456', look: 1, prop: 'none' });

/** A context at `scale` device px a CSS px, translated by (e, f), that records its copies. */
function target(scale: number, e = 0, f = 0): { ctx: CanvasRenderingContext2D; draws: { x: number; y: number; t: number[] }[] } {
  const draws: { x: number; y: number; t: number[] }[] = [];
  let t = [scale, 0, 0, scale, e, f];
  const ctx = Object.assign(stubContext(), {
    getTransform: () => ({ a: t[0], b: t[1], c: t[2], d: t[3], e: t[4], f: t[5] }),
    setTransform: (...n: number[]) => (t = n),
    save: () => {},
    restore: () => (t = [scale, 0, 0, scale, e, f]),
    drawImage: (_: unknown, x: number, y: number) => draws.push({ x, y, t: [...t] }),
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, draws };
}

describe('Ball2dCache (PLAN 7.181)', () => {
  it('draws a look once, and anew for a new flag image, tint, look, anger, size, scale or place off the pixel', () => {
    const c = new Ball2dCache();
    const a = c.get(8, ball(flagA), 1);
    expect(a).not.toBeNull();
    expect(c.get(8, ball(flagA), 1)).toBe(a);
    expect(c.get(8, ball(flagB), 1)).not.toBe(a);
    expect(c.get(8, { ...ball(flagA), tint: '#654321' }, 1)).not.toBe(a);
    expect(c.get(8, { ...ball(flagA), look: -1 }, 1)).not.toBe(a);
    expect(c.get(7, ball(flagA), 1)).not.toBe(a);
    expect(c.get(8, ball(flagA), 2)).not.toBe(a);
    expect(c.get(8, ball(flagA), 1, 0.25, 0)).not.toBe(a);
    // R302: angry eyes are a look of their own.
    expect(c.get(8, { ...ball(flagA), angry: true }, 1)).not.toBe(a);
    expect(made.length).toBe(8);
  });

  it('holds a hull and the engaged ring, the ball at its middle and its place off the pixel', () => {
    const b = new Ball2dCache().get(8, { ...ball(null), prop: 'hull', engaged: true }, 2, 0.25, 0.5)!;
    // A hull reaches 1.7 ball units out, 1.7 / BALL_R radii; the ring r + 2 × its width.
    expect(b.half).toBeGreaterThanOrEqual(2 * (1.7 / BALL_R) * 8);
    expect(made[0]!.w).toBe(2 * b.half);
    expect(made[0]!.transform).toEqual([2, 0, 0, 2, b.half + 0.25, b.half + 0.5]);
  });

  it('copies onto the device pixels, the ball within a quarter pixel of where it would be drawn', () => {
    const c = new Ball2dCache();
    const { ctx, draws } = target(1.5, 3, 0);
    // Centre at device (1.5 × 10.3 + 3, 1.5 × 20.1) = (18.45, 30.15): pixel (18, 30), place (0.5, 0.25).
    drawBall2dCached(ctx, c, 10.3, 20.1, 1.3, ball(flagA));
    const half = (c.get(1.3, ball(flagA), 1.5, 0.5, 0.25) as { half: number }).half;
    expect(made.length).toBe(1);
    expect(draws[0]).toEqual({ x: 18 - half, y: 30 - half, t: [1, 0, 0, 1, 0, 0] });
    // A place of 0.9 rounds up to the next pixel's 0.
    drawBall2dCached(ctx, c, (19.9 - 3) / 1.5, 20, 1.3, ball(flagA));
    expect(draws[1]!.x).toBe(20 - half);
  });

  it('a counter at a device scale of 2 or more is copied onto the whole pixel: one ball a flag, wherever it stands (ADR-1256)', () => {
    expect(counterPhases(3)).toBe(1);
    expect(counterPhases(2)).toBe(1);
    expect(counterPhases(1.5)).toBe(PHASES);
    // 25 places off the pixel, a fifth of a CSS px apart each way.
    const places = Array.from({ length: 25 }, (_, i) => [10 + (i % 5) / 5, 20 + Math.floor(i / 5) / 5] as const);
    const phone = new Ball2dCache(counterPhases);
    const { ctx, draws } = target(3);
    for (const [x, y] of places) drawBall2dCached(ctx, phone, x, y, 6, ball(flagA));
    expect(phone.made).toBe(1);
    // Each copy is within half a device pixel of the ball's centre: a sixth of a CSS px at 3.
    const half = (phone.get(6, ball(flagA), 3) as { half: number }).half;
    places.forEach(([x, y], i) => {
      expect(Math.abs(draws[i]!.x + half - 3 * x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(draws[i]!.y + half - 3 * y)).toBeLessThanOrEqual(0.5);
    });
    // Under a scale of 2 the quarter pixels stay, a ball each.
    made.length = 0;
    const desk = new Ball2dCache(counterPhases);
    const d = target(1);
    for (const [x, y] of places) drawBall2dCached(d.ctx, desk, x + 0.01, y + 0.01, 6, ball(flagA));
    expect(desk.made).toBeGreaterThan(9);
    expect(desk.made).toBe(made.length);
  });

  it('starts again past its most, so zooming does not keep every size', () => {
    const c = new Ball2dCache();
    const first = c.get(1, ball(flagA), 1);
    for (let i = 2; i <= 5000; i++) c.get(i / 8, ball(flagA), 1);
    expect(c.get(1, ball(flagA), 1)).not.toBe(first);
  });
});

// ROADMAP R514, ADR-1484: a marker's ball at T1 was drawn from its parts in every frame.
describe('the markers\' balls (R514)', () => {
  const geo = { w: 2048, h: 1024, kmPerCell: 19.6, wrapX: true };
  const cam = { cx: 1000, cy: 300, scale: 16 };
  const at = (id: number, nation: number, k: number): MarkerInput => ({ id, nation, x: 980 + 3 * k, y: 300, strength: 9000, full: 10000, symbol: 'infantry', engaged: false, target: null });
  const flags = [flagA, flagB];
  /** A frame of `markers` in the ball look, on an overlay that counts what is copied and what is clipped onto it. */
  const frame = (markers: MarkerInput[], scale = 1): { copied: number; clipped: number } => {
    const got = { copied: 0, clipped: 0 };
    const { ctx, draws } = target(scale);
    Object.assign(ctx, { clip: () => got.clipped++, measureText: () => ({ width: 9 }) });
    drawMarkers(ctx, markers, [], cam, geo, 1280, 720, 1, () => '#a04030', (n) => flags[n % 2]!, 1, AT_REST, undefined, 0, true);
    got.copied = draws.length;
    return got;
  };

  it('each look is drawn once and copied from then on, one a marker a frame; nothing is clipped onto the overlay', () => {
    const was = MARKER_BALLS.made;
    const markers = Array.from({ length: 12 }, (_, k) => at(k + 1, 1 + (k % 2), k));
    for (let k = 0; k < 60; k++) expect(frame(markers)).toEqual({ copied: 12, clipped: 0 });
    // Two nations' flags: two balls.
    expect(MARKER_BALLS.made - was).toBe(2);
    // One in contact wears the ring, one marching west looks west, an armoured one has its treads: a ball more each.
    const other = markers.map((m, k): MarkerInput => (k === 0 ? { ...m, engaged: true } : k === 2 ? { ...m, target: [900, 300] } : k === 4 ? { ...m, symbol: 'armour' } : m));
    for (let k = 0; k < 60; k++) expect(frame(other)).toEqual({ copied: 12, clipped: 0 });
    expect(MARKER_BALLS.made - was).toBe(5);
  });

  it('at a desk\'s ratios a ball is copied to the very place it was drawn at, in a few pictures; on a phone within half a pixel of it, in one', () => {
    for (const scale of [1, 1.25, 1.5, 1.75, 2, 2.625, 3]) {
      const was = MARKER_BALLS.made;
      // Where each copy has the ball's middle, in device px: its picture's corner, and the middle in the picture.
      const middles: [number, number][] = [];
      const { ctx } = target(scale);
      Object.assign(ctx, {
        measureText: () => ({ width: 9 }),
        drawImage: (c: unknown, x: number, y: number) => {
          const t = (c as { rec: { transform: number[] } }).rec.transform;
          middles.push([x + t[4]!, y + t[5]!]);
        },
      });
      // Of one look, each a little more than a CSS px from the next both ways.
      const markers = Array.from({ length: 24 }, (_, k): MarkerInput => ({ ...at(k + 1, 1, 0), x: 990 + (k * 17) / 256, y: 290 + (k * 17) / 256 }));
      const placed = drawMarkers(ctx, markers, [], cam, geo, 1280, 720, 1, () => `rgb(1, 2, ${Math.round(scale * 50)})`, () => flagA, 1, AT_REST, undefined, 0, true);
      expect([placed.length, middles.length]).toEqual([24, 24]);
      for (const [k, at] of placed.entries()) {
        // The box stands on a whole CSS px; the ball's middle is its own.
        const off = Math.hypot(middles[k]![0] - scale * (Math.round(at.x) + 13), middles[k]![1] - scale * (Math.round(at.y) + 8.5));
        expect(off, `${scale}, marker ${k}`).toBeLessThanOrEqual(scale < 2 ? 1e-9 : Math.SQRT1_2);
      }
      expect(MARKER_BALLS.made - was, `${scale}`).toBeLessThanOrEqual(scale < 2 ? 16 : 1);
    }
  });
});
