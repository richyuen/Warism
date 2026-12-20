import { describe, expect, it } from 'vitest';
import { COVERED_ALPHA, coverAlpha, drawNationLabels, type PlacedNationLabel } from '../../src/render/labels/nationLabels';

// ROADMAP R441 (ADR-1369): a letter of a nation's name that lies under a counter, a flag or a God figure is drawn faint.

describe('a name under what stands over it (R441)', () => {
  const box = { x: 100, y: 100, w: 40, h: 30 };

  it('is whole clear of every cover, faint with half its box or more under one, between by the share', () => {
    expect(coverAlpha(50, 50, 20, [box])).toBe(1);
    expect(coverAlpha(120, 115, 20, [])).toBe(1);
    // Wholly under: a letter of 20 px is 16 by 20.
    expect(coverAlpha(120, 115, 20, [box])).toBeCloseTo(COVERED_ALPHA, 6);
    // Half under (its right half): as faint.
    expect(coverAlpha(100, 115, 20, [box])).toBeCloseTo(COVERED_ALPHA, 6);
    // A quarter under: half way.
    expect(coverAlpha(96, 115, 20, [box])).toBeCloseTo(1 - (1 - COVERED_ALPHA) * 0.5, 6);
    // Touching: whole.
    expect(coverAlpha(92, 115, 20, [box])).toBe(1);
    // A cover half faded in: the letter half way to faint.
    expect(coverAlpha(120, 115, 20, [{ ...box, alpha: 0.25 }])).toBeCloseTo(1 - (1 - COVERED_ALPHA) * 0.5, 6);
    expect(coverAlpha(120, 115, 20, [{ ...box, alpha: 0 }])).toBe(1);
    // The one that hides most of it counts, not the sum.
    expect(coverAlpha(96, 115, 20, [box, { x: 0, y: 0, w: 90, h: 200 }])).toBeCloseTo(1 - (1 - COVERED_ALPHA) * 0.5, 6);
  });

  it('is drawn so: each letter at the name’s opacity times its own, and as before with no cover', () => {
    const alphas: string[] = [];
    let alpha = 1;
    const saved: number[] = [];
    const ctx = {
      save: () => saved.push(alpha),
      restore: () => { alpha = saved.pop()!; },
      translate: () => {},
      rotate: () => {},
      scale: () => {},
      strokeText: (ch: string) => alphas.push(`${ch} ${alpha.toFixed(3)}`),
      fillText: () => {},
      font: '',
      lineWidth: 1,
      set globalAlpha(a: number) { alpha = a; },
      get globalAlpha() { return alpha; },
    } as unknown as CanvasRenderingContext2D;
    const label: PlacedNationLabel = { id: 1, key: 1, text: 'AB', fontPx: 20, area: 1, curved: false, alpha: 0.5, glyphs: [{ ch: 'A', x: 50, y: 50, angle: 0 }, { ch: 'B', x: 120, y: 115, angle: 0 }] };
    drawNationLabels(ctx, [label], 'sans-serif', undefined, undefined, undefined, [box]);
    expect(alphas).toEqual(['A 0.500', `B ${(0.5 * COVERED_ALPHA).toFixed(3)}`]);
    alphas.length = 0;
    drawNationLabels(ctx, [label], 'sans-serif');
    expect(alphas).toEqual(['A 0.500', 'B 0.500']);
  });
});
