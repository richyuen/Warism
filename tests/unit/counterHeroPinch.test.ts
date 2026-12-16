import { describe, expect, it } from 'vitest';
import type { Camera, MapGeometry } from '../../src/render/camera';
import { worldToScreen } from '../../src/render/camera';
import { CounterLayer, type HeroCounter } from '../../src/render/units/counters';
import { idsAt } from '../../src/render/units/markers';

// ADR-1260: on the user's iPhone the heroes' counters left their places in a pinch and floated back to them after the
// lift; the others' counters did not. ADR-1261 (the user: "Why do the heroes have to move at all?", then "Keep heroes on
// their units"): each on its place, whatever is there.

/** A 2D context that draws nothing: text 6 px a letter, no transform. */
const nullCtx = (): CanvasRenderingContext2D =>
  new Proxy({} as Record<string | symbol, unknown>, {
    get(target, k) {
      if (k in target) return target[k];
      if (k === 'measureText') return (t: string) => ({ width: t.length * 6 });
      if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      return () => {};
    },
    set(target, k, v) {
      target[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

const GEO: MapGeometry = { w: 4000, h: 2000, kmPerCell: 5, wrapX: false };
const VW = 400;
const VH = 800;

const draw = (L: CounterLayer, cam: Camera, heroes: HeroCounter[], heroScale: number, now: number): void =>
  L.draw(nullCtx(), [], cam, GEO, VW, VH, 1, now, () => '#888', () => null, 1, false, heroes, heroScale);

const hero = (id: number, x: number, y: number, name: string, nation = 1): HeroCounter => ({ id, nation, naval: false, x, y, name });

/** How far hero `id`'s counter's middle is from its place, px. */
const offPlace = (L: CounterLayer, cam: Camera, h: HeroCounter): number => {
  const d = L.drawn.find((c) => c.hero === h.id)!;
  const [sx, sy] = worldToScreen(cam, h.x, h.y, VW, VH);
  return Math.hypot(d.x + d.w / 2 - sx, d.y + d.h / 2 - sy);
};

describe('hero counters in a pinch (ADR-1260)', () => {
  it('stay on their places as a zoom grows them, each frame, without easing back after', () => {
    const L = new CounterLayer();
    const h = hero(1, 2000, 1000, 'Char 2C');
    let cam: Camera = { cx: 2000, cy: 990, scale: 0.4 };
    L.holdLevel = true;
    // A pinch out of 16 frames, 33 ms apart, the counter growing from the others' size to twice.
    for (let f = 0; f <= 16; f++) {
      cam = { ...cam, scale: 0.4 * 2 ** (f / 16) };
      draw(L, cam, [h], 1 + f / 16, f * 33);
      const d = L.drawn.find((c) => c.hero === 1)!;
      const [sx, sy] = worldToScreen(cam, h.x, h.y, VW, VH);
      // Its box about its place, within the rounding of the box.
      expect(Math.abs(d.x + d.w / 2 - sx)).toBeLessThan(2 * (1 + f / 16));
      expect(Math.abs(d.y + d.h / 2 - sy)).toBeLessThan(2 * (1 + f / 16));
    }
    // Lifted: it stays where it is, within the box's rounding, and floats nowhere.
    L.holdLevel = false;
    draw(L, cam, [h], 2, 17 * 33);
    const lifted = L.drawn.find((c) => c.hero === 1)!;
    for (let f = 18; f < 40; f++) draw(L, cam, [h], 2, f * 33);
    const later = L.drawn.find((c) => c.hero === 1)!;
    expect(Math.hypot(later.x - lifted.x, later.y - lifted.y)).toBeLessThan(2);
    expect(L.animating(40 * 33)).toBe(false);
  });

  it('keep their groups while fingers pinch, and are grouped anew once they lift', () => {
    const L = new CounterLayer();
    // Four heroes of a nation a few cells apart: at the world's zoom folded into the first, "Char 2C +3" (ADR-1261: none
    // steps aside).
    const heroes = [hero(1, 2000, 1000, 'Char 2C'), hero(2, 2030, 1003, 'Richelieu'), hero(3, 1970, 997, 'TOG II'), hero(4, 2004, 1030, 'Maus')];
    const at = (scale: number): Camera => ({ cx: 2000, cy: 1000, scale });
    const texts = (): string[] => L.drawn.filter((d) => d.hero !== undefined).map((d) => d.text).sort();
    const steps = (): number[] => L.drawn.filter((d) => d.hero !== undefined).map((d) => d.hero!).sort();
    draw(L, at(0.2), heroes, 1, 0);
    const before = texts();
    expect(before).toEqual(['Char 2C +3']);
    const leads = steps();
    // A pinch in, far enough for the four to stand apart: the same counter under the fingers.
    L.holdLevel = true;
    for (let f = 1; f <= 10; f++) {
      draw(L, at(0.2 * 2 ** (f / 2)), heroes, 1, f * 33);
      expect(texts()).toEqual(before);
      expect(steps()).toEqual(leads);
    }
    // Lifted: grouped for the zoom reached, each its own.
    L.holdLevel = false;
    draw(L, at(0.2 * 2 ** 5), heroes, 1, 11 * 33);
    expect(texts()).toEqual(['Char 2C', 'Maus', 'Richelieu', 'TOG II']);
  });

  it("stand on their places when another nation's is over them, and a click there opens each in turn (ADR-1261)", () => {
    const L = new CounterLayer();
    const cam: Camera = { cx: 2000, cy: 1000, scale: 1 };
    // A French hero and a German one 8 cells apart: their boxes overlap. They stepped a height apart.
    const fr = hero(1, 2000, 1000, 'Char 2C', 1);
    const de = hero(2, 2008, 1004, 'Maus', 2);
    draw(L, cam, [fr, de], 1, 0);
    const drawn = L.drawn.filter((d) => d.hero !== undefined);
    expect(drawn.map((d) => d.text).sort()).toEqual(['Char 2C', 'Maus']);
    for (const h of [fr, de]) expect(offPlace(L, cam, h)).toBeLessThan(1);
    // Where both are drawn: the one drawn last first, then the other.
    const [sx, sy] = worldToScreen(cam, 2004, 1002, VW, VH);
    expect(idsAt(drawn.map((d) => ({ ...d, members: d.heroes ?? [d.hero!] })), sx, sy)).toEqual([2, 1]);
  });

  it("stand on their places at the screen's edge, cut by it, as the map pans (ADR-1261)", () => {
    const L = new CounterLayer();
    const h = hero(1, 2000, 1000, 'Char 2C');
    // Its place 2 px inside the left edge, then on it: kept whole inside the screen, it slid along the edge.
    for (const [f, cx] of [2000 + VW / 2 - 2, 2000 + VW / 2].entries()) {
      const cam: Camera = { cx, cy: 1000, scale: 1 };
      draw(L, cam, [h], 1, f * 33);
      expect(offPlace(L, cam, h)).toBeLessThan(1);
    }
  });
});

describe('idsAt (ADR-1261)', () => {
  const box = (x: number, y: number, members: number[]) => ({ x, y, w: 40, h: 20, members });
  it('the formations drawn under a point, the top first and each stack in its order', () => {
    const boxes = [box(0, 0, [5, 6]), box(100, 0, [7]), box(20, 10, [9])];
    expect(idsAt(boxes, 30, 15)).toEqual([9, 5, 6]);
    expect(idsAt(boxes, 5, 5)).toEqual([5, 6]);
    expect(idsAt(boxes, 110, 5)).toEqual([7]);
    expect(idsAt(boxes, 300, 5)).toEqual([]);
  });
  it("a hero's vehicle wider than its box answers where it is drawn, over what is under it (ROADMAP R380)", () => {
    const under = box(60, 0, [3]);
    const hero = { ...box(20, 0, [8]), hit: { x: 0, y: -10, w: 90, h: 30 } };
    // Beside its box, on its vehicle: the hero first, then the marker under it; over the box's top, on its crew's ball.
    expect(idsAt([under, hero], 70, 5)).toEqual([8, 3]);
    expect(idsAt([under, hero], 30, -5)).toEqual([8]);
    // Its box alone, as before: the marker under the vehicle's end only.
    expect(idsAt([under, { ...box(20, 0, [8]) }], 70, 5)).toEqual([3]);
  });
});
