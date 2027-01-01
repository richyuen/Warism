import { describe, expect, it } from 'vitest';
import { BALL_QUAD, BALL_QUAD_MAX, BALL_R, BallClass, BOB_H, BOB_HZ, dressOf } from '../../src/render/units/ballShader';
import { DRESS_NAMES, DRESSES, type Dress, dressGlsl, dressReach, type Shape } from '../../src/render/units/dress';
import { MARKER_BALL_R, markerProp } from '../../src/render/units/markers';
import { Frame, frameOf, symbolOf, UNIT_TYPE_LOOKS } from '../../src/shared/unitLooks';
import { RULES_1805, TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { RULES_1848, TEMPLATES_1848 } from '../../src/sim/scenario1848';

// ROADMAP R524 (ADR-1414): what a ball of 1848 wears and rides in, one list of shapes for the map's shader and the markers'
// canvas.

const all: [string, Dress][] = DRESS_NAMES.map((d) => [d, DRESSES[d]]);
const shapes = (d: Dress): readonly Shape[] => [...d.behind, ...d.front];

/** Whether a point is on a shape. */
function on(s: Shape, x: number, y: number): boolean {
  if ('rod' in s) {
    const [x0, y0, x1, y1] = s.rod;
    const t = Math.min(1, Math.max(0, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2)));
    return Math.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) <= s.half;
  }
  if ('box' in s) {
    const [cx, cy, hx, hy] = s.box;
    const [dx, dy] = [Math.abs(x - cx) - hx + s.round, Math.abs(y - cy) - hy + s.round];
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) <= s.round;
  }
  if ('oval' in s) return ((x - s.oval[0]) / s.oval[2]) ** 2 + ((y - s.oval[1]) / s.oval[3]) ** 2 <= 1;
  return s.poly.every(([ax, ay], i) => {
    const [bx, by] = s.poly[(i + 1) % s.poly.length]!;
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
  });
}
/** A dress on grey ground about a grey ball, `r` px the ball's radius: a colour a pixel, the mean of sixteen points of it. */
function picture(d: Dress, r: number): number[][] {
  const [unit, half] = [BALL_R / r, Math.ceil((BALL_QUAD_MAX * r) / BALL_R)];
  const out: number[][] = [];
  for (let py = -half; py < half; py++)
    for (let px = -half; px < half; px++) {
      const sum = [0, 0, 0];
      for (let k = 0; k < 16; k++) {
        const [x, y] = [(px + ((k % 4) + 0.5) / 4) * unit, (py + (Math.floor(k / 4) + 0.5) / 4) * unit];
        const c = (d.front.findLast((s) => on(s, x, y)) ?? (Math.hypot(x, y) <= BALL_R ? undefined : d.behind.findLast((s) => on(s, x, y))))?.fill ?? [0.6, 0.6, 0.6];
        c.forEach((v, i) => (sum[i]! += v / 16));
      }
      out.push(sum);
    }
  return out;
}

describe('the dress of 1848 (ADR-1414)', () => {
  it('fits its sprite: the quad holds every shape and its outline, and little more', () => {
    for (const [name, d] of all) {
      expect(d.quad, `${name}: holds ${dressReach(d).toFixed(2)}`).toBeGreaterThanOrEqual(dressReach(d) + 0.03);
      expect(d.quad, `${name}: not much more`).toBeLessThanOrEqual(dressReach(d) + 0.25);
      expect(d.quad, name).toBeLessThanOrEqual(BALL_QUAD_MAX);
    }
  });

  it('is drawn in its own quad and bobs its own way: the shader reads both by its class', () => {
    for (const [name, d] of all) {
      const c = BallClass[name as keyof typeof DRESSES];
      expect([BALL_QUAD[c], BOB_H[c], BOB_HZ[c]], name).toEqual([d.quad, ...d.bob]);
    }
    expect(BALL_QUAD.length).toBe(Object.keys(BallClass).length);
  });

  it('has its polygons convex, their corners clockwise on the screen: the shader takes the inside of every edge', () => {
    for (const [name, d] of all)
      for (const s of shapes(d)) {
        if (!('poly' in s)) continue;
        const p = s.poly;
        expect(p.length, name).toBeGreaterThanOrEqual(3);
        for (let i = 0; i < p.length; i++) {
          const [a, b, c] = [p[i]!, p[(i + 1) % p.length]!, p[(i + 2) % p.length]!];
          const turn = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
          expect(turn, `${name}: corner ${i + 1} of ${JSON.stringify(p)}`).toBeGreaterThan(0);
        }
      }
  });

  it('leaves the eyes free: a hat ends above them, a deck, a wheel and a horse are below', () => {
    // The eyes stand from -0.36 to 0.16 (`BALL_EYE_Y` about its half height); a hat's brim may touch their upper lid.
    for (const [name, d] of all)
      for (const s of d.front) {
        if (d.flag === 'below') {
          const foot = 'rod' in s ? Math.max(s.rod[1], s.rod[3]) + s.half : 'poly' in s ? Math.max(...s.poly.map((q) => q[1])) : ('box' in s ? s.box : s.oval)[1] + ('box' in s ? s.box : s.oval)[3];
          expect(foot, `${name}: ${JSON.stringify(s)}`).toBeLessThanOrEqual(-0.25);
        }
        if (name === 'sail' || name === 'steam') {
          const top = 'rod' in s ? Math.min(s.rod[1], s.rod[3]) - s.half : 'poly' in s ? Math.min(...s.poly.map((q) => q[1])) : ('box' in s ? s.box : s.oval)[1] - ('box' in s ? s.box : s.oval)[3];
          const beside = 'rod' in s && Math.min(s.rod[0], s.rod[2]) > 1;
          if (!beside) expect(top, `${name}: ${JSON.stringify(s)}`).toBeGreaterThanOrEqual(0.12);
        }
      }
  });

  it('tells each hat from every other at the size of a formation\'s marker, by its shape and its colours (ROADMAP R557)', () => {
    const hats = all.filter(([, d]) => d.flag === 'below');
    expect(hats.length).toBe(8);
    const drawn = hats.map(([name, d]) => [name, picture(d, MARKER_BALL_R)] as const);
    // How many pixels' worth of black against white two of them differ by.
    const apart = drawn.flatMap(([a, p], i) => drawn.slice(i + 1).map(([b, q]) => [p.reduce((s, c, k) => s + Math.hypot(...c.map((v, j) => v - q[k]![j]!)) / Math.sqrt(3), 0), `${a}, ${b}`] as const)).sort((x, y) => x[0] - y[0]);
    expect(apart.length).toBe(28);
    expect(apart[0]![0], apart.slice(0, 4).map(([v, w]) => `${w}: ${v.toFixed(1)}`).join(' | ')).toBeGreaterThan(18);
  });

  it('is written to the shader shape by shape, numbers and all', () => {
    for (const [name, d] of all) {
      for (const list of [d.behind, d.front]) {
        const text = dressGlsl(list);
        expect(text.split('over(c, a,').length - 1, name).toBe(list.length);
        expect(text, name).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });

  it('is on a formation\'s marker what it is on its battalions', () => {
    for (const [templates, { units }] of [[TEMPLATES_1848, RULES_1848], [TEMPLATES_1805, RULES_1805]] as const)
      for (const t of templates) {
        const u = units.find((x) => x.id === t.elements[0]!.type)!;
        const dress = dressOf(frameOf('', u.look));
        expect(dress, t.id).not.toBeNull();
        expect(markerProp(symbolOf(t), u.look), t.id).toBe(dress);
      }
  });

  it('is worn by no frame of 1938', () => {
    const own = new Set<number>(UNIT_TYPE_LOOKS.map((l) => Frame[l]));
    for (const f of Object.values(Frame)) expect(dressOf(f) !== null, String(f)).toBe(own.has(f));
  });
});
