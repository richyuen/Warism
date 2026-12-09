import { describe, expect, it } from 'vitest';
import { aimAt, Director, DIRECTOR_GAP_MS, DIRECTOR_HOLD_MS, DIRECTOR_STALE_MS, fightToShow, nextShot, shotKey, type Fight } from '../../src/app/director';
import { EventKind } from '../../src/shared/events';
import type { TickerRow } from '../../src/shared/history';

// ROADMAP R142: the director's rules, by its hooks: a cut no sooner than DIRECTOR_GAP_MS after the last and
// DIRECTOR_HOLD_MS after the camera stood; a strike before what waits; what stands in a close view is seen without a
// flight; old news passed over; the player's hand turns it off.

const row = (tick: number, kind: number, x: number): TickerRow => ({ i: tick, tick, kind, a: 1, b: 2, x, y: 10, an: '', bn: '', of: '' });

/** A director whose camera is at `at.x`, a flight taking `flightMs`, the view `at.km` across and 20 cells wide. */
function rig(flightMs = 1000) {
  const d = new Director();
  const at = { x: -100, until: 0, km: 1500, now: 0 };
  const flown: number[] = [];
  d.go = (x) => {
    flown.push(x);
    at.x = x;
    at.until = at.now + flightMs;
  };
  d.moving = () => at.now < at.until;
  d.inView = (x) => Math.abs(x - at.x) < 10;
  d.kmAcross = () => at.km;
  const run = (ms: number): void => {
    for (let t = 0; t < ms; t += 16) {
      at.now += 16;
      d.update(at.now);
    }
  };
  return { d, at, flown, run };
}

describe('the director (ROADMAP R142)', () => {
  it('cuts no sooner than its gap and its hold, and sees what stands in the view', () => {
    const { d, at, flown, run } = rig();
    d.toggle([], 0);
    d.add([row(1, EventKind.WarDeclared, 100), row(2, EventKind.MajorBattleStarted, 200), row(3, EventKind.CapitalCaptured, 205), row(4, EventKind.WarDeclared, 300)], 0);
    run(20_000);
    // 205 stands in the view of 200: seen there, never flown to.
    expect(flown).toEqual([100, 200, 300]);
    expect(d.seen.map((s) => s.key)).toEqual([shotKey(row(1, EventKind.WarDeclared, 100)), shotKey(row(2, EventKind.MajorBattleStarted, 200)), shotKey(row(3, EventKind.CapitalCaptured, 205)), shotKey(row(4, EventKind.WarDeclared, 300))]);
    const gaps = d.cuts.slice(1).map((c, i) => c - d.cuts[i]!);
    for (const g of gaps) expect(g).toBeGreaterThanOrEqual(Math.max(DIRECTOR_GAP_MS, 1000 + DIRECTOR_HOLD_MS));
    expect(at.x).toBe(300);
  });

  it('a strike goes before what waits', () => {
    const { d, flown, run } = rig();
    d.toggle([], 0);
    d.add([row(1, EventKind.WarDeclared, 100), row(2, EventKind.WarDeclared, 200)], 0);
    run(100);
    d.add([row(3, EventKind.NukeCasualties, 900)], 100);
    run(12_000);
    expect(flown).toEqual([100, 900, 200]);
  });

  it('a far view sees nothing: it flies there', () => {
    const { d, at, flown, run } = rig();
    at.x = 100;
    at.km = 20_000;
    d.toggle([], 0);
    d.add([row(1, EventKind.WarDeclared, 100)], 0);
    run(100);
    expect(flown).toEqual([100]);
  });

  it('old news is passed over', () => {
    // The first flight outlasts the second's time to wait.
    const late = rig(DIRECTOR_STALE_MS * 2);
    late.d.toggle([], 0);
    late.d.add([row(1, EventKind.WarDeclared, 100), row(2, EventKind.WarDeclared, 200)], 0);
    late.run(DIRECTOR_STALE_MS * 2 + 5000);
    // The second waited out its time behind a flight that did not end: passed over.
    expect(late.flown).toEqual([100]);
  });

  it("the player's hand turns it off; off, it takes no rows", () => {
    const { d, flown, run } = rig();
    d.toggle([], 0);
    d.add([row(1, EventKind.WarDeclared, 100), row(2, EventKind.WarDeclared, 200)], 0);
    run(100);
    d.stop();
    expect(d.on.value).toBe(false);
    run(20_000);
    expect(flown).toEqual([100]);
    d.add([row(3, EventKind.WarDeclared, 300)], 0);
    d.toggle([], 0);
    run(20_000);
    expect(flown).toEqual([100]);
  });

  it('on, it starts at the newest row of the ticker of its kinds', () => {
    const { d, flown, run } = rig();
    d.toggle([row(1, EventKind.WarDeclared, 100), row(2, EventKind.CapitalCaptured, 200), row(3, EventKind.PeaceSigned, 300)], 0);
    run(100);
    expect(flown).toEqual([200]);
  });
});

// ROADMAP R339 (ADR-1236): toward the fights. A cut to a row aims at the fight nearest its place, the place kept in the
// view; a row with a fight near goes first; with nothing waiting and no fight in the view, a cut to the largest fight
// with no caption; a row flown to and not seen when the camera stands is not cut to again.
describe('the director toward the fights (ROADMAP R339)', () => {
  const reach = [30, 20] as const;

  it('aims at the nearest fight within twice the reach, by at most the reach each way', () => {
    expect(aimAt({ x: 100, y: 100 }, [], reach)).toEqual({ x: 100, y: 100 });
    // Too far: the place itself.
    expect(aimAt({ x: 100, y: 100 }, [{ x: 161, y: 100, n: 9 }], reach)).toEqual({ x: 100, y: 100 });
    // Near: all the way.
    expect(aimAt({ x: 100, y: 100 }, [{ x: 110, y: 95, n: 1 }], reach)).toEqual({ x: 110, y: 95 });
    // Beyond the reach: the place at the reach's edge, so it stays in the view.
    expect(aimAt({ x: 100, y: 100 }, [{ x: 150, y: 135, n: 1 }], reach)).toEqual({ x: 130, y: 120 });
    // The nearest of two, by the reach's measure.
    expect(aimAt({ x: 100, y: 100 }, [{ x: 100, y: 130, n: 9 }, { x: 125, y: 100, n: 1 }], reach)).toEqual({ x: 125, y: 100 });
    // Across a looping map's seam.
    expect(aimAt({ x: 2, y: 50 }, [{ x: 995, y: 50, n: 1 }], reach, 1000)).toEqual({ x: -5, y: 50 });
  });

  it('a cut with no row goes to the largest fight, none when one is in the view', () => {
    const fights: Fight[] = [{ x: 0, y: 0, n: 2 }, { x: 500, y: 0, n: 7 }, { x: 900, y: 0, n: 3 }];
    expect(fightToShow(fights, () => false)).toEqual({ x: 500, y: 0, n: 7 });
    expect(fightToShow(fights, (x) => x === 900)).toBeNull();
    expect(fightToShow([], () => false)).toBeNull();
  });

  it('a row with a fight near goes first, a strike before it', () => {
    const fights: Fight[] = [{ x: 300, y: 10, n: 4 }];
    const q = [
      { kind: EventKind.WarDeclared, x: 100, y: 10 },
      { kind: EventKind.CapitalCaptured, x: 290, y: 10 },
    ];
    expect(nextShot(q, fights, reach)).toBe(1);
    expect(nextShot(q, [], reach)).toBe(0);
    // A fight at the row's very place is near it too.
    expect(nextShot(q, [{ x: 290, y: 10, n: 4 }], reach)).toBe(1);
    expect(nextShot([{ kind: EventKind.NukeCasualties, x: 100, y: 10 }, ...q], fights, reach)).toBe(0);
  });

  it('cuts to a fight with no caption when nothing waits, aims a row at the fight, and does not cut a row twice', () => {
    const { d, at, flown, run } = rig();
    let fights: Fight[] = [{ x: 400, y: 10, n: 5 }];
    d.fights = () => fights;
    d.aimReach = () => reach;
    d.toggle([], 0);
    run(10_000);
    // Nothing waits: to the fight, nothing said, the cut's key null.
    expect(flown).toEqual([400]);
    expect(d.caption.value).toBeNull();
    expect(d.cutKeys).toEqual([null]);
    // A row near a fight: the cut aims at the fight, and says the row.
    fights = [{ x: 215, y: 10, n: 5 }];
    d.add([row(5, EventKind.CapitalCaptured, 200)], at.now);
    run(10_000);
    expect(flown).toEqual([400, 215]);
    expect(d.caption.value?.tick).toBe(5);
    expect(d.cutKeys.at(-1)).toBe(shotKey(row(5, EventKind.CapitalCaptured, 200)));
    // The fallback, for a place no flight showed (the page puts it in the view, `game.tsx`'s `go`): a row whose place
    // the view at the camera's stand does not hold is not seen, and not cut to again.
    fights = [];
    d.inView = () => false;
    d.add([row(6, EventKind.WarDeclared, 600)], at.now);
    run(30_000);
    expect(flown.filter((x) => x === 600)).toHaveLength(1);
    expect(d.seen.map((s) => s.key)).not.toContain(shotKey(row(6, EventKind.WarDeclared, 600)));
  });

  it('a row flown to goes stale on the way no more: it is seen when the camera stands', () => {
    const { d, at, flown, run } = rig(3000);
    d.toggle([], 0);
    run(5000);
    // 44 s old at the cut, 47 s when the camera stands.
    d.add([row(7, EventKind.CapitalCaptured, 300)], at.now - (DIRECTOR_STALE_MS - 1000));
    run(4000);
    expect(flown).toEqual([300]);
    expect(d.seen.map((s) => s.key)).toContain(shotKey(row(7, EventKind.CapitalCaptured, 300)));
  });
});
