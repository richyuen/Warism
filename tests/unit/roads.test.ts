import { describe, expect, it } from 'vitest';
import { ROAD_FLOATS, ROAD_REACH, RoadNet, roadNet } from '../../src/render/fx/roads';

// ROADMAP R440c (ADR-1368): the picture's roads between neighbouring towns.

const roadsOf = (net: Float32Array): number[][] => {
  const out: number[][] = [];
  for (let i = 0; i < net.length; i += ROAD_FLOATS) out.push([...net.subarray(i, i + ROAD_FLOATS)]);
  return out;
};
const all = (): boolean => true;

describe('the roads between towns (R440c)', () => {
  it('joins neighbours and not past them: three towns in a row have two roads, the ends none between them', () => {
    const net = roadsOf(roadNet([{ x: 10, y: 10 }, { x: 12, y: 10 }, { x: 14, y: 10 }], 100, false, all));
    expect(net.map((r) => [r[0], r[2]])).toEqual([[10, 12], [12, 14]]);
    for (const r of net) expect(Math.abs(r[4]!)).toBeLessThanOrEqual(1);
  });

  it('joins no two towns further apart than its reach, and none across water', () => {
    expect(roadNet([{ x: 10, y: 10 }, { x: 10 + ROAD_REACH + 0.5, y: 10 }], 100, false, all).length).toBe(0);
    expect(roadNet([{ x: 10, y: 10 }, { x: 10 + ROAD_REACH - 0.5, y: 10 }], 100, false, all).length).toBe(ROAD_FLOATS);
    // A strait a quarter of a cell wide between the two.
    const strait = (x: number): boolean => x < 11.9 || x > 12.15;
    expect(roadNet([{ x: 10, y: 10 }, { x: 14, y: 10 }], 100, false, strait).length).toBe(0);
  });

  it('goes the short way over the seam of a looping map, the far end unfolded; none there on a map with edges', () => {
    const towns = [{ x: 1, y: 10 }, { x: 99, y: 10 }];
    expect(roadsOf(roadNet(towns, 100, true, all)).map((r) => [r[0], r[2]])).toEqual([[1, -1]]);
    expect(roadNet(towns, 100, false, all).length).toBe(0);
  });

  it('joins two towns past a third that stands aside, and not through one that stands between', () => {
    // The third is nearer to both than they are to each other, and outside the circle between them.
    expect(roadsOf(roadNet([{ x: 10, y: 10 }, { x: 14, y: 10 }, { x: 12, y: 13 }], 100, false, all)).length).toBe(3);
    expect(roadsOf(roadNet([{ x: 10, y: 10 }, { x: 14, y: 10 }, { x: 12, y: 11 }], 100, false, all)).map((r) => [r[0], r[2]])).toEqual([[10, 12], [14, 12]]);
  });

  it('is the same net each time, and a town alone has no road', () => {
    const towns = Array.from({ length: 60 }, (_, i) => ({ x: 20 + ((i * 37) % 23) * 0.9, y: 20 + ((i * 53) % 19) * 0.8 }));
    const a = roadNet(towns, 100, false, all);
    expect([...roadNet(towns, 100, false, all)]).toEqual([...a]);
    expect(a.length / ROAD_FLOATS).toBeGreaterThan(40);
    expect(roadNet([{ x: 5, y: 5 }], 100, false, all).length).toBe(0);
  });
});

describe('the net kept (ROADMAP R497)', () => {
  const towns = [{ x: 10, y: 10 }, { x: 12, y: 10 }, { x: 14, y: 10 }];
  const coast = {};
  it('is not made again for the same towns sent anew, as a capital that moves sends them', () => {
    const net = new RoadNet();
    const first = net.of(towns, 100, false, coast, all);
    expect(net.of(towns.map((t) => ({ ...t })), 100, false, coast, all)).toBe(first);
    expect(net.made).toBe(1);
  });
  it('is made again for a town moved, added or gone, and for another coast', () => {
    const net = new RoadNet();
    net.of(towns, 100, false, coast, all);
    const moved = [towns[0]!, { x: 12, y: 11 }, towns[2]!];
    expect(net.of(moved, 100, false, coast, all)).toEqual(roadNet(moved, 100, false, all));
    expect(net.of([...moved, { x: 16, y: 10 }], 100, false, coast, all).length).toBeGreaterThan(net.of(moved, 100, false, coast, all).length);
    expect(net.made).toBe(4);
    expect(net.of(moved, 100, false, {}, () => false).length).toBe(0);
    expect(net.made).toBe(5);
  });
});
