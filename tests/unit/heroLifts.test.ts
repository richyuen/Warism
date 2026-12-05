import { describe, expect, it } from 'vitest';
import { HERO_LIFT_PX_MS, HERO_REACH, heroBeside, heroClear, heroCover, HeroLifts, MARKER_H } from '../../src/render/units/markers';

// ROADMAP R131: a hero's marker at T1 chose its place anew in each frame against that frame's markers (R34g's
// `heroClear`). In R125's wheel run (seed 56951, day 30, 900 to 1,758 m/px and back) it leapt 30 px at a step, and
// for a frame to the other side of its unit (136 px) while the boxes about it eased. Now it keeps its side while
// it stands off and moves at HERO_LIFT_PX_MS.

const box = (x: number, y: number): { x: number; y: number; w: number; h: number; alpha: number } => ({ x, y, w: 26, h: MARKER_H, alpha: 1 });

describe("a hero's marker keeps its side and moves at a speed (ROADMAP R131)", () => {
  it('heroClear: on its place where it covers none; else above or below, and the side it had while it must stand off', () => {
    expect(heroClear([box(200, 200)], 100, 100, 2)).toBe(100);
    // A marker under its lower half, and three more below that: above covers less.
    const above = [box(90, 110), box(90, 150), box(60, 150), box(120, 150)];
    const up = heroClear(above, 100, 100, 2);
    expect(up).toBeLessThan(100);
    // The same with the markers over it: below.
    const below = [box(90, 70), box(90, 30), box(60, 30), box(120, 30)];
    const down = heroClear(below, 100, 100, 2);
    expect(down).toBeGreaterThan(100);
    // It stood below and the markers are now those that would send it above: it stays below, clear of what it covers.
    const kept = heroClear(above, 100, 100, 2, 1);
    expect(kept).toBeGreaterThan(100);
    expect(heroClear(below, 100, 100, 2, -1)).toBeLessThan(100);
    // Clear on its place, it goes back there whatever side it had.
    expect(heroClear([box(200, 200)], 100, 100, 2, 1)).toBe(100);
  });

  it('a marker new to the view stands where it should at once; then it moves 6 px a frame at most', () => {
    const lifts = new HeroLifts();
    lifts.begin();
    expect(lifts.side(7)).toBe(0);
    expect(lifts.lift(7, -32, 1000)).toBe(-32);
    lifts.end();
    expect(lifts.animating()).toBe(false);
    // The markers under it change: 60 px above now. A frame of 16 ms: 4.8 px of the way.
    lifts.begin();
    expect(lifts.side(7)).toBe(-1);
    expect(lifts.lift(7, -60, 1016)).toBeCloseTo(-32 - HERO_LIFT_PX_MS * 16, 9);
    lifts.end();
    expect(lifts.animating()).toBe(true);
    // A slow frame (400 ms: a scripted zoom's step) is no leap: 20 ms of the way.
    lifts.begin();
    const slow = lifts.lift(7, -60, 1416);
    lifts.end();
    expect(slow).toBeCloseTo(-32 - HERO_LIFT_PX_MS * 36, 9);
    // It comes to rest there, each frame no more than 6 px.
    let at = slow;
    let now = 1416;
    for (let i = 0; i < 40 && lifts.animating(); i++) {
      now += 16;
      lifts.begin();
      const next = lifts.lift(7, -60, now);
      lifts.end();
      expect(Math.abs(next - at)).toBeLessThanOrEqual(6 + 1e-9);
      at = next;
    }
    expect(at).toBe(-60);
    expect(lifts.animating()).toBe(false);
  });

  it('one not drawn for half a second, or after a clear, stands where it should at once', () => {
    const lifts = new HeroLifts();
    lifts.begin();
    lifts.lift(7, -32, 1000);
    lifts.end();
    lifts.begin();
    expect(lifts.lift(7, 40, 1600)).toBe(40);
    lifts.end();
    // Not in a frame: forgotten.
    lifts.begin();
    lifts.end();
    lifts.begin();
    expect(lifts.side(7)).toBe(0);
    expect(lifts.lift(7, -20, 1616)).toBe(-20);
    lifts.end();
    lifts.clear();
    lifts.begin();
    expect(lifts.lift(7, 50, 1632)).toBe(50);
    lifts.end();
  });

  it("of: how far a hero's marker stood from it in the last frame, for its order's line and its arrow (ROADMAP R290)", () => {
    const lifts = new HeroLifts();
    expect(lifts.of(7)).toBe(0);
    lifts.begin();
    // Formation 7's copies of a looping map (keys id * 4 + copy): the one in the view stands off, the other covers none.
    lifts.lift(7 * 4, 0, 1000);
    lifts.lift(7 * 4 + 1, -32, 1000);
    lifts.lift(8 * 4, 40, 1000);
    // Not of this frame until it is drawn.
    expect(lifts.of(7)).toBe(0);
    lifts.end();
    expect(lifts.of(7)).toBe(-32);
    expect(lifts.of(8)).toBe(40);
    expect(lifts.of(9)).toBe(0);
    // On its way: where it was drawn, not where it should stand.
    lifts.begin();
    lifts.lift(7 * 4 + 1, 0, 1016);
    lifts.end();
    expect(lifts.of(7)).toBeCloseTo(-32 + 16 * HERO_LIFT_PX_MS, 9);
    lifts.clear();
    expect(lifts.of(7)).toBe(0);
  });

  it('through a change of the markers that would flip it for a frame it stays on its side', () => {
    const lifts = new HeroLifts();
    const frames = [
      [box(90, 110), box(90, 150), box(60, 150), box(120, 150)],
      [box(90, 110), box(90, 70), box(60, 30), box(120, 30), box(90, 30)],
      [box(90, 110), box(90, 150), box(60, 150), box(120, 150)],
    ];
    // By the frame's markers alone the middle frame is on the other side.
    expect(frames.map((f) => Math.sign(heroClear(f, 100, 100, 2) - 100))).toEqual([-1, 1, -1]);
    const sides: number[] = [];
    let last = 0;
    frames.forEach((f, i) => {
      lifts.begin();
      const lift = lifts.lift(7, heroClear(f, 100, 100, 2, lifts.side(7)) - 100, 1000 + i * 16);
      lifts.end();
      if (i > 0) expect(Math.abs(lift - last)).toBeLessThanOrEqual(6 + 1e-9);
      last = lift;
      sides.push(Math.sign(lift));
    });
    expect(sides).toEqual([-1, -1, -1]);
  });
});
// ROADMAP R291: stepping on with no bound (R288c) the Maus's marker stood 341 px from its place by Berlin. Now within
// HERO_REACH of its heights, over or under its place or beside it.
describe("a hero's marker stands within reach of its place (ROADMAP R291)", () => {
  const reach = HERO_REACH * MARKER_H * 2;
  // A column of markers through its place, six over it and six under it, 2 px left of it.
  const column = Array.from({ length: 13 }, (_, k) => box(85, 100 - 8 + (k - 6) * (MARKER_H + 2)));

  it('heroClear: no further than the reach, on either side, where no place that near is clear', () => {
    for (const side of [0, -1, 1]) {
      const y = heroClear(column, 100, 100, 2, side);
      expect(Math.abs(y - 100)).toBeLessThanOrEqual(reach);
      // None clear: the place that covers the least of those it may take, never more than its own place.
      expect(heroCover(column, 100, y, 2)).toBeGreaterThan(0);
      expect(heroCover(column, 100, y, 2)).toBeLessThanOrEqual(heroCover(column, 100, 100, 2));
    }
    // Its side has no clear place in reach and the other has: the other (it kept its side at any distance until R291).
    const wall = [box(87, 110), box(87, 146), box(87, 182), box(87, 218), box(87, 254)];
    const y = heroClear(wall, 100, 100, 2, 1);
    expect(y).toBeLessThan(100);
    expect(heroCover(wall, 100, y, 2)).toBe(0);
  });

  it('heroBeside: just left or right of what it covers, the nearer, the side it had while that is clear; null with none in reach', () => {
    const x = heroBeside(column, 100, 100, 2)!;
    expect(heroCover(column, x, 100, 2)).toBe(0);
    expect(Math.abs(x - 100)).toBeLessThanOrEqual(reach);
    // The column is a little left of its place: right is nearer.
    expect(x).toBeGreaterThan(100);
    expect(heroBeside(column, 100, 100, 2, -1)!).toBeLessThan(100);
    expect(heroBeside(column, 100, 100, 2, 1)).toBe(x);
    // Two more columns where it would stand on the right, the last beyond its reach: left, whatever side it had.
    const two = [...column, ...column.map((b) => ({ ...b, x: b.x + 60 })), ...column.map((b) => ({ ...b, x: b.x + 120 }))];
    const left = heroBeside(two, 100, 100, 2, 1)!;
    expect(left).toBeLessThan(100);
    expect(heroCover(two, left, 100, 2)).toBe(0);
    // Rows of markers further than the reach to both sides: none.
    const rows = Array.from({ length: 13 }, (_, k) => box(100 - 13 + (k - 6) * 28, 95));
    expect(heroBeside(rows, 100, 100, 2)).toBeNull();
    // Clear where it is: there.
    expect(heroBeside([box(300, 300)], 100, 100, 2)).toBe(100);
    // Clear of a stack's tag and a retreat's badge, 4 px past their box's sides: 6 px from the column.
    expect(x - 26).toBe(85 + 26 + 6);
    // Not outside the view while its place is in it: in a view that ends short of the right place, left.
    expect(heroBeside(column, 100, 100, 2, 1, 26, 0, 150)!).toBeLessThan(100);
    // With its place outside the view, as ever.
    expect(heroBeside(column, 100, 100, 2, 1, 26, 0, 90)).toBe(x);
  });

  it('random markers about it, 2,000 times: within reach, never over more than on its own place, clear where a step clears it', () => {
    let seed = 12345;
    const rnd = (): number => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    let [stood, beside] = [0, 0];
    for (let n = 0; n < 2000; n++) {
      const placed = Array.from({ length: 1 + Math.floor(rnd() * 10) }, () => box(100 - 13 + (rnd() - 0.5) * 160, 100 - 8 + (rnd() - 0.5) * 300));
      for (const [wide, above] of [[26, 0], [52, 6]] as const) {
        const side = Math.floor(rnd() * 3) - 1;
        const y = heroClear(placed, 100, 100, 2, side, wide, above);
        expect(Math.abs(y - 100)).toBeLessThanOrEqual(reach);
        const here = heroCover(placed, 100, 100, 2, wide, above);
        expect(heroCover(placed, 100, y, 2, wide, above)).toBeLessThanOrEqual(here);
        if (here === 0) expect(y).toBe(100);
        else stood++;
        if (heroCover(placed, 100, y, 2, wide, above) === 0) continue;
        const x = heroBeside(placed, 100, 100, 2, side, wide, above, 400);
        if (x === null) continue;
        beside++;
        expect(Math.abs(x - 100)).toBeLessThanOrEqual(reach);
        expect(heroCover(placed, x, 100, 2, wide, above)).toBe(0);
        expect(x - wide).toBeGreaterThanOrEqual(0);
      }
    }
    // The cases are there.
    expect(stood).toBeGreaterThan(500);
    expect(beside).toBeGreaterThan(20);
  });

  it('HeroLifts: how far beside its formation, kept apart from how far under it', () => {
    const lifts = new HeroLifts();
    lifts.begin();
    lifts.lift(7 * 4, 40, 1000);
    lifts.lift(HeroLifts.across(7 * 4), -90, 1000);
    lifts.lift(HeroLifts.across(0), 12, 1000);
    lifts.end();
    expect(lifts.of(7)).toBe(40);
    expect(lifts.besideOf(7)).toBe(-90);
    expect(lifts.side(HeroLifts.across(7 * 4))).toBe(-1);
    // Formation 0's first copy has a key of its own (not its lift's negative).
    expect(lifts.besideOf(0)).toBe(12);
    expect(lifts.of(0)).toBe(0);
  });
});

