import { describe, expect, it } from 'vitest';
import terrain from '../../data/terrain.json' with { type: 'json' };
import { Terrain } from '../../src/shared/terrain';
import { NATIONS_1938 } from '../../src/sim/scenario1938';
import { GREY_DARK, GREY_LIGHT, hueOf, isLightGround, leastLight, lightGroundBlend, terrainLuma, SEA_COLOR, SEA_HUE, SEA_HUE_FAR, SEA_HUE_NEAR, SHIP_SEA_DARK, shipTint, SpriteTints, splineWeights, SPRITE_LIGHT, spriteTint } from '../../src/render/units/tint';

// PLAN 3.11e (the critic's R3-B3: "Soviet tanks are tinted pink, near Poland's own pink",
// `critic/shots/c3j_12_tank_live_006m_2.png`): a sprite's tint was its nation's colour mixed
// 45% toward white. The Soviet Union's dark red (143, 29, 29) came out (194, 131, 131), a pale
// red beside Poland's (226, 157, 169). The tint is now the nation's colour, made lighter only
// where it is dark, with its hue and its saturation kept.

type Rgb = [number, number, number];
const rgb = (c: number): Rgb => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const own = (tag: string): number => parseInt(NATIONS_1938.find((n) => n.tag === tag)!.color.slice(1), 16);
const apart = (a: number, b: number): number => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]!));

/** Hue (degrees), saturation and lightness of a colour (HSL). */
function hsl(c: number): { h: number; s: number; l: number } {
  const [r, g, b] = rgb(c).map((v) => v / 255) as Rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

describe('the tint of a nation\'s sprites', () => {
  it('the Soviet Union\'s keeps its hue and its saturation', () => {
    const [from, to] = [hsl(own('SOV')), hsl(spriteTint(own('SOV')))];
    expect(Math.abs(to.h - from.h)).toBeLessThan(2);
    // Before: 0.66 of the colour, 0.34 of the tint.
    expect(to.s).toBeGreaterThan(from.s - 0.03);
  });

  it('a nation light enough keeps its colour', () => {
    for (const tag of ['POL', 'ROM', 'JAP', 'FIN']) expect(spriteTint(own(tag)), tag).toBe(own(tag));
  });

  it('no nation\'s tint is darker than the least a sprite needs, and none is changed but in lightness', () => {
    for (const n of NATIONS_1938) {
      const c = parseInt(n.color.slice(1), 16);
      const [from, to] = [hsl(c), hsl(spriteTint(c))];
      expect(to.l, n.tag).toBeGreaterThan(SPRITE_LIGHT - 0.005);
      if (from.s > 0.05) expect(Math.abs(to.h - from.h), n.tag).toBeLessThan(3);
      expect(Math.abs(to.s - from.s), n.tag).toBeLessThan(0.03);
    }
  });

  it('the Soviet Union\'s and Poland\'s are further apart than they were, and Germany\'s and Poland\'s as far as before', () => {
    // Before: 56 and 61 apart in RGB.
    expect(apart(spriteTint(own('SOV')), spriteTint(own('POL')))).toBeGreaterThan(75);
    expect(apart(spriteTint(own('GER')), spriteTint(own('POL')))).toBeGreaterThan(61);
    // The Soviet red stays darker than Poland's: the lightness is half of what tells the two.
    expect(hsl(spriteTint(own('SOV'))).l).toBeLessThan(hsl(spriteTint(own('POL'))).l - 0.1);
  });

  // PLAN 7.9b (critic run 7, German tanks "all one grey"): a colour near grey is lighter, to GREY_LIGHT for a grey.
  it("a grey's tint is light: Germany's at GREY_LIGHT; a colour of full saturation as before", () => {
    expect(leastLight(0)).toBe(GREY_LIGHT);
    expect(leastLight(1)).toBe(SPRITE_LIGHT);
    expect(hsl(spriteTint(own('GER'))).l).toBeGreaterThanOrEqual(GREY_LIGHT - 0.005);
    expect(hsl(spriteTint(own('GER'))).s).toBeLessThan(0.01);
    // Germany's from Poland's and from France's by more than before (61 and the French 47 apart).
    expect(apart(spriteTint(own('GER')), spriteTint(own('FRA')))).toBeGreaterThan(120);
  });

  // ADR-676 (tankSides1938 at 9ffb0274: on a plain at seed 7781 German tanks 6.8 off the ground's
  // lightness, the bar 20): GREY_LIGHT is told from a forest, not from a plain. On a light ground a
  // grey is made dark; a colour with a hue is the same on either ground.
  // ROADMAP R53o (ADR-888): the ground is judged as it is drawn, the terrain's luma blended by the kinds of
  // ground of the cells about the point (nine of them since R533), not by the class of the cell under it. A plains cell beside a forest cell (seed 7781's
  // French border): by the class, the point just inside the forest light and the point just inside the plains dark,
  // a ground between them under both; blended, the same on either side of the edge, and a cell's own class at its middle.
  it('a grey is judged against the ground blended as drawn, not by the cell under it', () => {
    const colour = (id: string): number => parseInt(terrain.terrain.find((t) => t.id === id)!.color.slice(1), 16);
    const luma: number[] = [];
    luma[Terrain.Water] = 0;
    luma[Terrain.Forest] = terrainLuma(colour('forest'));
    luma[Terrain.Plains] = terrainLuma(colour('plains'));
    // Forest west of x = 10, plains from it.
    const classAt = (cx: number): number => (cx < 10 ? Terrain.Forest : Terrain.Plains);
    expect(lightGroundBlend(9.95, 5.5, classAt, luma)).toBe(lightGroundBlend(10.05, 5.5, classAt, luma));
    expect(lightGroundBlend(9.5, 5.5, classAt, luma), "a forest cell's middle").toBe(false);
    expect(lightGroundBlend(10.5, 5.5, classAt, luma), "a plains cell's middle").toBe(true);
    // Where the blend crosses LIGHT_GROUND_LUMA, between the two middles: the plains' share there is the spline's, and counts by its cube.
    const plains = (x: number): number => {
      const p = x < 10 ? splineWeights(x - 9)[2] : 1 - splineWeights(x - 10)[0];
      return p ** 3 / (p ** 3 + (1 - p) ** 3);
    };
    let [x0, x1] = [9.5, 10.5];
    for (let k = 0; k < 30; k++) {
      const x = (x0 + x1) / 2;
      if (luma[Terrain.Forest]! + plains(x) * (luma[Terrain.Plains]! - luma[Terrain.Forest]!) < 125) x0 = x;
      else x1 = x;
    }
    expect(splineWeights(0.3).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect([9.5, 10, 10.5].map((x) => Math.round(plains(x) * 1000)), 'a wood at its cell\'s middle, half at the edge').toEqual([3, 500, 997]);
    expect(lightGroundBlend(x0 - 0.02, 5.5, classAt, luma)).toBe(false);
    expect(lightGroundBlend(x0 + 0.02, 5.5, classAt, luma)).toBe(true);
    // The sea's colour has no part in the ground's (R533): plains to the shore, and past it where the fine coast has land in a cell of water.
    const shore = (cx: number): number => (cx < 10 ? Terrain.Water : Terrain.Plains);
    for (const x of [10.5, 10.1, 9.9, 9.5, 5]) expect(lightGroundBlend(x, 5.5, shore, luma), `plains by the sea at ${x}`).toBe(true);
  });

  it("on a light ground a grey is at GREY_DARK; a hue's tint is the same on either", () => {
    const colour = (id: string): number => parseInt(terrain.terrain.find((t) => t.id === id)!.color.slice(1), 16);
    for (const t of ['plains', 'grassland', 'hills', 'mountains', 'desert', 'tundra', 'marsh', 'urban', 'ice']) expect(isLightGround(colour(t)), t).toBe(true);
    expect(isLightGround(colour('forest'))).toBe(false);
    const ger = own('GER');
    expect(hsl(spriteTint(ger, true)).l).toBeCloseTo(GREY_DARK, 2);
    expect(hsl(spriteTint(0xcccccc, true)).l).toBeCloseTo(GREY_DARK, 2);
    expect(hsl(spriteTint(ger, false)).l).toBeGreaterThanOrEqual(GREY_LIGHT - 0.005);
    for (const n of NATIONS_1938) {
      const c = parseInt(n.color.slice(1), 16);
      if (hsl(c).s >= 0.3) expect(spriteTint(c, true), n.tag).toBe(spriteTint(c));
    }
  });
});

// PLAN 7.41b (critic run 11, naval 7; ADR-602): at 20 m/px a ship's middle is its grey marks and its
// hull's fill mixed, and a blue hull at SPRITE_LIGHT mixed with them was the navy sea's colour
// (France's battleship 13 from it, summed RGB), and was made lighter. On the printed sea (R456, ADR-1383)
// the sea is light: a ship of a hue near the sea's is darker.
describe("the tint of a nation's ships", () => {
  it("the sea's hue is the map's sea", () => {
    expect(SEA_HUE).toBeCloseTo(hsl(SEA_COLOR).h, 6);
    expect(Math.round(SEA_HUE)).toBe(174);
  });

  it("a light colour of the sea's hue is darker than its sprites', to SHIP_SEA_DARK, its hue and saturation kept", () => {
    const teal = 0x6fd6cc;
    const [sprite, ship] = [hsl(spriteTint(teal)), hsl(shipTint(teal))];
    expect(sprite.l).toBeGreaterThan(SHIP_SEA_DARK + 0.1);
    expect(ship.l).toBeLessThan(SHIP_SEA_DARK + 0.005);
    expect(Math.abs(ship.h - sprite.h)).toBeLessThan(3);
    expect(Math.abs(ship.s - sprite.s)).toBeLessThan(0.03);
  });

  it("a hue far from the sea's and a grey are as their sprites'", () => {
    for (const tag of ['ENG', 'SOV', 'GER', 'ITA', 'JAP']) expect(shipTint(own(tag)), tag).toBe(spriteTint(own(tag)));
  });

  it("no nation's ship is lighter than its sprites', and every one near the sea's hue is at most SHIP_SEA_DARK", () => {
    for (const n of NATIONS_1938) {
      const c = parseInt(n.color.slice(1), 16);
      const [sprite, ship] = [hsl(spriteTint(c)), hsl(shipTint(c))];
      expect(ship.l, n.tag).toBeLessThan(sprite.l + 0.005);
      const off = Math.abs(((hueOf(spriteTint(c)) - SEA_HUE + 540) % 360) - 180);
      if (sprite.s >= 0.3 && off <= SEA_HUE_NEAR) expect(ship.l, n.tag).toBeLessThan(SHIP_SEA_DARK + 0.005);
      if (off >= SEA_HUE_FAR) expect(shipTint(c), n.tag).toBe(spriteTint(c));
    }
  });
});

// ROADMAP R514, ADR-1484: the ground was asked for under each of the thousands of elements a view at T1 is sent, at every
// snapshot, and only a grey's tint goes by it.
describe('the tints of the sprites, worked out once (R514)', () => {
  it('each nation\'s are `spriteTint`\'s and `shipTint`\'s, and the ground is asked for under a grey\'s men alone', () => {
    const T = new SpriteTints();
    const asked = new Set<string>();
    for (const n of NATIONS_1938) {
      const c = own(n.tag);
      for (let k = 0; k < 2; k++)
        for (const light of [false, true]) {
          const onLight = (): boolean => (asked.add(n.tag), light);
          expect(T.of(c, false, onLight), `${n.tag} on ${light ? 'light' : 'dark'} ground`).toBe(spriteTint(c, light));
        }
      const was = asked.size;
      expect(T.of(c, true, () => (asked.add('a ship'), true)), `${n.tag}'s ships`).toBe(shipTint(c));
      expect(asked.size).toBe(was);
    }
    // Germany's grey is one; most nations' colours are none.
    expect(asked.has('GER')).toBe(true);
    expect(asked.has('SOV')).toBe(false);
    for (const n of NATIONS_1938) expect(asked.has(n.tag), n.tag).toBe(spriteTint(own(n.tag), true) !== spriteTint(own(n.tag)));
    expect(asked.size).toBeLessThan(NATIONS_1938.length / 4);
  });
});
