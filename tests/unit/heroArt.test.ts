import { describe, expect, it } from 'vitest';
import heroUnits from '../../data/units/heroes.json';
import { BALL_R, EYE_GAP, EYE_RX, EYE_RY, EYES_ACROSS, EYES_TILT, EYES_UP, SHIP_FLAG_BOTTOM } from '../../src/render/units/ballShader';
import { HERO_KINDS, heroKindOf, SIDE_BALL_R, SIDE_CUT, SIDE_H, SIDE_W, sideAnchor } from '../../src/render/units/heroArt';
import { heroSideBox } from '../../src/render/units/heroLayer';

// ROADMAP R288: each hero its own picture, its nation's ball its crew.

describe('the heroes’ pictures', () => {
  it('one a hero unit type, in the data’s order', () => {
    expect(HERO_KINDS).toEqual(heroUnits.types.map((t) => t.id));
    for (const [k, id] of HERO_KINDS.entries()) {
      expect(heroKindOf(`template.${id}`), id).toBe(k);
      expect(heroKindOf(`unit.${id}`), id).toBe(k);
      expect(heroKindOf(id), id).toBe(k);
    }
    for (const other of ['template.infantry_div', 'template.battle_squadron', 'hero', '']) expect(heroKindOf(other), other).toBe(-1);
  });

  it('the crew’s ball is whole inside its picture’s box, with room ahead of it and behind', () => {
    for (let k = 0; k < HERO_KINDS.length; k++) {
      const [ax, ay] = sideAnchor(k);
      expect(ay - SIDE_BALL_R, `${HERO_KINDS[k]}: the ball's top`).toBeGreaterThanOrEqual(0);
      expect(ay + SIDE_BALL_R, `${HERO_KINDS[k]}: the ball's foot`).toBeLessThanOrEqual(SIDE_H);
      expect(ax - 1.5 * SIDE_BALL_R, `${HERO_KINDS[k]}: behind the ball`).toBeGreaterThanOrEqual(0);
      expect(ax + 1.5 * SIDE_BALL_R, `${HERO_KINDS[k]}: ahead of the ball`).toBeLessThanOrEqual(SIDE_W);
    }
  });

  it('the picture covers the ball only under its eyes, whichever way it looks, and its flag is whole above the cut', () => {
    // The eyes' lowest point, ball units (the ball's radius is BALL_R of them): looking down.
    const eyesFoot = EYES_UP + EYES_TILT + EYE_RY;
    expect(SIDE_CUT * BALL_R).toBeGreaterThan(eyesFoot + 0.04);
    // And the eyes are inside the ball's width (no part of them over the picture's side).
    expect(EYES_ACROSS + EYE_GAP + EYE_RX).toBeLessThan(BALL_R);
    // The flag is drawn whole above a hull's deck (R56e): the cut is at it or below.
    expect(SIDE_CUT * BALL_R).toBeGreaterThanOrEqual(SHIP_FLAG_BOTTOM - 0.02);
  });

  it('on the screen the ball’s middle is the picture’s anchor, mirrored for a hero that faces west', () => {
    for (let k = 0; k < HERO_KINDS.length; k++) {
      const [ax, ay] = sideAnchor(k);
      for (const ballPx of [10, 37, 160]) {
        const px = (BALL_R * 0.5 * ballPx) / SIDE_BALL_R;
        const east = heroSideBox({ kind: k, x: 100, y: -40, ballPx, right: true, formation: 1, copy: 0 });
        const west = heroSideBox({ kind: k, x: 100, y: -40, ballPx, right: false, formation: 1, copy: 0 });
        expect(100 - east.x0).toBeCloseTo(ax * px, 9);
        expect(east.x1 - 100).toBeCloseTo((SIDE_W - ax) * px, 9);
        expect(west.x1 - 100).toBeCloseTo(ax * px, 9);
        expect(100 - west.x0).toBeCloseTo((SIDE_W - ax) * px, 9);
        for (const b of [east, west]) {
          expect(-40 - b.y0).toBeCloseTo(ay * px, 9);
          expect(b.y1 - b.y0).toBeCloseTo(SIDE_H * px, 9);
          // The cut: SIDE_CUT of the ball's radius on the screen under its middle.
          expect(b.cut - -40).toBeCloseTo(SIDE_CUT * BALL_R * 0.5 * ballPx, 9);
        }
      }
    }
  });
});
