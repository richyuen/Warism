import { describe, expect, it } from 'vitest';
import { dotLook, UNNAMED_DOT } from '../../src/render/labels/cityLabels';

// ROADMAP R446 (ADR-1372): a town's dot whose name is not drawn is smaller and fainter.

describe('a town’s dot by its name (R446)', () => {
  it('is whole with its name, smaller and fainter without, between while the name fades', () => {
    expect(dotLook(4, 1)).toEqual([4, 1]);
    expect(dotLook(4, 0)).toEqual([4 * UNNAMED_DOT.r, UNNAMED_DOT.alpha]);
    const [r, a] = dotLook(4, 0.5);
    expect(r).toBeCloseTo(4 * (UNNAMED_DOT.r + 1) / 2, 9);
    expect(a).toBeCloseTo((UNNAMED_DOT.alpha + 1) / 2, 9);
    expect(dotLook(4, 2)).toEqual([4, 1]);
    expect(dotLook(4, -1)).toEqual(dotLook(4, 0));
    expect(UNNAMED_DOT.r).toBeLessThan(1);
    expect(UNNAMED_DOT.alpha).toBeLessThan(1);
  });
});
