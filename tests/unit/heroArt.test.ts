import { describe, expect, it } from 'vitest';
import heroUnits from '../../data/units/heroes.json';
import { BALL_R, EYE_GAP, EYE_RX, EYE_RY, EYES_ACROSS, EYES_TILT, EYES_UP, SHIP_FLAG_BOTTOM } from '../../src/render/units/ballShader';
import { HERO_KINDS, heroKindOf, SIDE_BALL_R, SIDE_CUT, SIDE_H, SIDE_W, sideAnchor, sideMuzzle, topMuzzle, topRing } from '../../src/render/units/heroArt';
import { heroSideBox, heroSideMuzzle, heroTopMuzzle } from '../../src/render/units/heroLayer';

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

  // ROADMAP R337: a hero tank's shot leaves the end of its picture's gun.
  const tanks = HERO_KINDS.flatMap((id, k) => (['hero_t28', 'hero_t42', 'hero_maus', 'hero_tog2', 'hero_char2c', 'hero_p100', 'hero_o_i'].includes(id) ? [k] : []));

  it('each hero tank has a main gun in both looks, a ship none; only the T28’s is its hull’s', () => {
    expect(tanks).toHaveLength(7);
    for (const [k, id] of HERO_KINDS.entries()) {
      const tank = tanks.includes(k);
      expect(topMuzzle(k) !== null, id).toBe(tank);
      expect(sideMuzzle(k) !== null, id).toBe(tank);
      if (tank) expect(topMuzzle(k)!.turret, id).toBe(id !== 'hero_t28' && topRing(k) !== null);
    }
  });

  it('from above the muzzle turns with the hull about its middle, and with the turret about its ring', () => {
    for (const k of tanks) {
      const m = topMuzzle(k)!;
      const ring = m.turret ? topRing(k)! : ([0, 0] as const);
      // At 64 px a sprite a unit is a px: facing east, the turret on it, the gun's end its record's place from the ring.
      const at = (facing: number, aim: number): readonly [number, number] => heroTopMuzzle({ kind: k, x: 10, y: -4, sidePx: 64, facing, aim })!;
      const east = at(0, 0);
      expect(east[0], HERO_KINDS[k]).toBeCloseTo(10 + ring[0] + m.at[0], 6);
      expect(east[1], HERO_KINDS[k]).toBeCloseTo(-4 + ring[1] + m.at[1], 6);
      // Turned whole by a quarter (y down): the same about the middle.
      const south = at(Math.PI / 2, Math.PI / 2);
      expect(south[0], HERO_KINDS[k]).toBeCloseTo(10 - ring[1] - m.at[1], 6);
      expect(south[1], HERO_KINDS[k]).toBeCloseTo(-4 + ring[0] + m.at[0], 6);
      // The turret alone turned: the ring stays, the gun about it; a casemate's does not turn.
      const aimed = at(0, Math.PI);
      expect(aimed[0], HERO_KINDS[k]).toBeCloseTo(m.turret ? 10 + ring[0] - m.at[0] : east[0], 6);
      // Twice as large on the screen: twice as far from the middle.
      const big = heroTopMuzzle({ kind: k, x: 0, y: 0, sidePx: 128, facing: 0.7, aim: 1.9 })!;
      const small = heroTopMuzzle({ kind: k, x: 0, y: 0, sidePx: 64, facing: 0.7, aim: 1.9 })!;
      expect(big[0], HERO_KINDS[k]).toBeCloseTo(2 * small[0], 6);
      expect(big[1], HERO_KINDS[k]).toBeCloseTo(2 * small[1], 6);
    }
  });

  it('from the side the muzzle is ahead of the ball by the picture’s units, mirrored for a hero that faces west', () => {
    for (const k of tanks) {
      const [ax, ay] = sideAnchor(k);
      const [mx, my] = sideMuzzle(k)!;
      expect(mx, HERO_KINDS[k]).toBeGreaterThan(ax);
      expect(mx, HERO_KINDS[k]).toBeLessThanOrEqual(SIDE_W);
      const s = { kind: k, x: 50, y: 20, ballPx: 80, right: true, formation: 1, copy: 0 };
      const px = (BALL_R * 0.5 * s.ballPx) / SIDE_BALL_R;
      const east = heroSideMuzzle(s)!;
      const west = heroSideMuzzle({ ...s, right: false })!;
      expect(east[0], HERO_KINDS[k]).toBeCloseTo(50 + (mx - ax) * px, 6);
      expect(west[0], HERO_KINDS[k]).toBeCloseTo(50 - (mx - ax) * px, 6);
      expect(east[1], HERO_KINDS[k]).toBeCloseTo(20 + (my - ay) * px, 6);
      expect(west[1], HERO_KINDS[k]).toBe(east[1]);
      // It is inside the picture's box on the screen.
      const box = heroSideBox(s);
      expect(east[0], HERO_KINDS[k]).toBeLessThanOrEqual(box.x1 + 1e-9);
      expect(east[1], HERO_KINDS[k]).toBeGreaterThan(box.y0);
    }
  });
});
