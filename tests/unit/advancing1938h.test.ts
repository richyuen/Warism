import { describe, expect, it } from 'vitest';
import { ADVANCE_REACH_KM, pressesAt } from '../../src/shared/advances';
import { isLand } from '../../src/shared/terrain';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { kmPerCell, project } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { marchTo, waitsForFront } from '../../src/sim/systems/movement';
import { frontNeighbours, holdHours } from '../../src/sim/systems/territory';
import { FIGHT_DAYS, TRACK_PROBE } from '../../src/sim/track';
import { Domain, type World } from '../../src/sim/world';
import { advancing } from '../../src/worker/advancing';
import { assets1938 } from '../helpers/earth';

// ROADMAP R235 (ADR-1162; the user: "the arrows are misleading here", the replay's 23 November 1939 at Strasbourg):
// a march is an advance, and its arrow bold, only onto land its nation may take today. Across a front the historical
// track holds no march is one; in the days before a stage, a march of the taker's side onto the stage's land is, and
// no other. Asked of the world by the worker (`advancing`), as the territory system asks it (`World.closed`).

const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
// Western Poland, taken by Germany on 15 January 1938, its window from the 8th; the front held from the 1st.
const RING: [number, number][] = [[14.0, 54.5], [19.0, 54.5], [19.0, 50.0], [14.0, 50.0]];
const WAR: TimelineFile['events'][number] = { date: '1938-01-01', kind: 'war', attackers: ['GER'], defenders: ['POL'] };
const HELD: TimelineFile = {
  events: [WAR, { date: '1938-01-01', hour: 1, kind: 'hold', sides: [['GER'], ['POL']], until: '1939-01-01' }, { date: '1938-01-15', hour: 1, kind: 'occupy', by: 'GER', of: ['POL'], ring: RING }],
};
const STAGE = 14 * 24 + 1;
const OPEN = STAGE - FIGHT_DAYS * 24;

/** The world of `timeline` three hours in, its AI off: the marches of a test stay as it orders them. */
function world(timeline: TimelineFile): Sim {
  const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(SIZE_1938.w) }, timeline);
  sim.step(3, quiet);
  sim.world.settings.aiEnabled = false;
  return sim;
}

/**
 * Three marches ordered now, each onto land a nation at war with its own holds, within an advance's reach: Germany's
 * onto the stage's land (`into`), Germany's onto Poland's land beside the ring, east of it (`beside`), and Poland's
 * onto Germany's (`back`). Their formations' ids. `asBefore`: ordered as before the hold began (ROADMAP R236: across a
 * held front no march onto the foe's land is ordered; one under way from before is what the view may still be shown).
 */
function marches(w: World, asBefore = false): { into: number; beside: number; back: number } {
  TRACK_PROBE.holdsOff = asBefore;
  try {
    return ordered(w);
  } finally {
    TRACK_PROBE.holdsOff = false;
  }
}

function ordered(w: World): { into: number; beside: number; back: number } {
  const { w: W, h: H } = w.cells;
  const [GER, POL] = [id('GER'), id('POL')];
  const [u0, v0] = project(14.0, 54.5);
  const [u1, v1] = project(19.0, 50.0);
  const inRing = (x: number, y: number): boolean => x + 0.5 >= u0 * W && x + 0.5 <= u1 * W && y + 0.5 >= v0 * H && y + 0.5 <= v1 * H;
  const f = w.formations;
  /** A land formation of `nation` on land, and a cell `foe` holds 2.5 to 5 cells from it for which `ok`: the march ordered, its id. */
  const march = (nation: number, foe: number, ok: (x: number, y: number) => boolean, not: readonly number[] = []): number => {
    let found = 0;
    f.forEach((fid) => {
      if (found !== 0 || not.includes(fid) || f.cols.nation[fid] !== nation || w.rules?.templates[f.cols.template[fid]!]?.domain !== Domain.land || w.offLand(fid)) return;
      const [fx, fy] = [Math.floor(f.cols.x[fid]!), Math.floor(f.cols.y[fid]!)];
      for (let dy = -5; dy <= 5 && found === 0; dy++) {
        for (let dx = -5; dx <= 5 && found === 0; dx++) {
          const d = Math.hypot(dx, dy);
          const [x, y] = [fx + dx, fy + dy];
          if (d < 2.5 || d > 5 || w.cells.controller[y * W + x] !== foe || !ok(x, y)) continue;
          if (marchTo(w, fid, x + 0.5, y + 0.5)) found = fid;
        }
      }
    });
    expect(found, `a march of nation ${nation} onto nation ${foe}'s land`).toBeGreaterThan(0);
    return found;
  };
  const into = march(GER, POL, inRing);
  const beside = march(GER, POL, (x, y) => !inRing(x, y) && x + 0.5 > u1 * W + 3, [into]);
  const back = march(POL, GER, () => true);
  for (const m of [into, beside, back]) expect(f.cols.moving[m], `march ${m}`).toBe(1);
  return { into, beside, back };
}

/** Which of `ids` are on an advance, as the worker asks it for a snapshot: by their routes (ROADMAP R241). */
function onAdvance(w: World, ids: readonly number[]): number[] {
  const got = advancing(w, ids, kmPerCell(w.cells.w));
  return ids.filter((x) => got.has(x));
}

describe('which marches are advances across a front the historical track holds (ROADMAP R235)', () => {
  it('none across a held front; in the days of a stage, the taker\'s onto the stage\'s land alone', () => {
    const sim = world(HELD);
    const w = sim.world;
    // The front held, no stage near: each march goes over land of a nation at war with its own, and none is an advance.
    expect(w.holds(id('GER'), id('POL'))).toBe(true);
    const first = marches(w, true);
    expect(onAdvance(w, [first.into, first.beside, first.back])).toEqual([]);
    // The stage's window opens. Marches ordered afresh, from where the formations are now: Germany's onto the stage's
    // land is an advance. Not Germany's onto Poland's land beside the ring, nor Poland's onto Germany's: the hold
    // stands there, whatever is fought for elsewhere (a hold asked of the two nations alone would give all three).
    while (sim.tick < OPEN + 1) sim.step(1, quiet);
    const then = marches(w);
    expect(onAdvance(w, [then.into, then.beside, then.back])).toEqual([then.into]);
  }, 300_000);

  it('the same marches with no hold between the two: each an advance, as in any war', () => {
    const w = world({ events: [WAR] }).world;
    expect(w.holds(id('GER'), id('POL'))).toBe(false);
    const m = marches(w);
    expect(onAdvance(w, [m.into, m.beside, m.back])).toEqual([m.into, m.beside, m.back]);
  }, 300_000);
});

// ROADMAP R241 (ADR-1165; the user: "the arrows in far zoom looked like they crossed far into enemy territory, but at
// close zoom it looked like it was in held territory"). Which march is an advance is asked of its route, and the
// answer is the cell it presses on: the first of its route an enemy holds, where it will wait (PLAN 1.14) and where
// its arrow ends. Until R241 it was asked of the line the view draws, straight from the formation to its target: a
// march along its own side of a front that bends was an advance over land its route never entered.
describe('an advance is by its route, and presses on the first cell of it an enemy holds (ROADMAP R241)', () => {
  it("onto the enemy's land: the first cell of the route that is its; to its own land round a corner of the enemy's, the line over it: none", () => {
    const w = world({ events: [WAR] }).world;
    const [GER, POL] = [id('GER'), id('POL')];
    const f = w.formations;
    const c = f.cols;
    const W = w.cells.w;
    const km = kmPerCell(W);
    // Germany's march onto Poland's land: it presses on the first of Poland's cells along its route.
    const m = marches(w);
    const path = Array.from(w.paths.get(m.into)!);
    const first = path.find((cell, k) => k > 0 && w.cells.controller[cell] === POL);
    expect(first).toBeDefined();
    expect(advancing(w, [m.into], km).get(m.into)).toBe(first);
    // A German march over Germany's own land, 5 cells one way and 2 the other: its route takes some of the cells its
    // straight line lies over and not others. One of those others, near the formation, is made Poland's: a corner of
    // the enemy's land the line lies over and the route goes by.
    /** The cells the straight line from (x0, y0) to (x1, y1) lies over, in its order. */
    const under = (x0: number, y0: number, x1: number, y1: number): number[] => {
      const out: number[] = [];
      for (let k = 0; k <= 200; k++) {
        const cell = Math.floor(y0 + ((y1 - y0) * k) / 200) * W + Math.floor(x0 + ((x1 - x0) * k) / 200);
        if (out[out.length - 1] !== cell) out.push(cell);
      }
      return out;
    };
    let round = 0;
    let corner = -1;
    f.forEach((fid) => {
      if (round !== 0 || fid === m.into || fid === m.beside || fid === m.back || c.moving[fid] === 1) return;
      if (c.nation[fid] !== GER || w.rules?.templates[c.template[fid]!]?.domain !== Domain.land || w.offLand(fid)) return;
      const [fx, fy] = [Math.floor(c.x[fid]!), Math.floor(c.y[fid]!)];
      for (const [dx, dy] of [[5, 2], [-5, 2], [5, -2], [-5, -2], [2, 5], [-2, 5], [2, -5], [-2, -5]] as const) {
        if (round !== 0) break;
        const [x, y] = [fx + dx, fy + dy];
        if (w.cells.controller[y * W + x] !== GER || !marchTo(w, fid, x + 0.5, y + 0.5)) continue;
        const way = new Set(w.paths.get(fid)!);
        const beside = under(c.x[fid]!, c.y[fid]!, x + 0.5, y + 0.5).filter((cell) => !way.has(cell) && w.cells.controller[cell] === GER);
        if (beside.length > 0 && [...way].every((cell) => w.cells.controller[cell] === GER)) {
          round = fid;
          corner = beside[0]!;
        } else {
          // Not this one: the order is taken back.
          c.moving[fid] = 0;
          w.paths.delete(fid);
        }
      }
    });
    expect(round, "a German march over Germany's land whose line lies over a cell its route goes by").toBeGreaterThan(0);
    w.setController(corner, POL);
    expect(w.cells.controller[corner]).toBe(POL);
    // The line lies over Poland's land within an advance's reach; the route has none of it.
    const [fx, fy] = [c.x[round]!, c.y[round]!];
    expect(Math.hypot((corner % W) + 0.5 - fx, Math.floor(corner / W) + 0.5 - fy)).toBeLessThan(ADVANCE_REACH_KM / km);
    expect(Array.from(w.paths.get(round)!).some((cell) => w.cells.controller[cell] === POL)).toBe(false);
    expect(advancing(w, [round], km).has(round)).toBe(false);
  }, 300_000);
});

// Germany against Poland and Czechoslovakia, the two on one side; Germany's front with Czechoslovakia held, with Poland
// free (ROADMAP R244a, R244c).
const WAR2: TimelineFile['events'][number] = { date: '1938-01-01', kind: 'war', attackers: ['GER'], defenders: ['POL', 'CZS'] };
const HOLD_CZS: TimelineFile['events'][number] = { date: '1938-01-01', hour: 1, kind: 'hold', sides: [['GER'], ['CZS']], until: '1939-01-01' };
/** The cells of central Europe looked in: Germany's borders with Poland and with Czechoslovakia. */
const BOX = { x0: 1085, x1: 1150, y0: 245, y1: 300 };

/** The world of `events` on `seed` three hours in, its AI off. */
const still = (events: TimelineFile['events'], seed: number): Sim => {
  const sim = new Sim({ scenario: '1938h', seed, assets: assets1938(SIZE_1938.w) }, { events });
  sim.step(3, quiet);
  sim.world.settings.aiEnabled = false;
  return sim;
};
/** Formation `f` put in the middle of `cell`, off any march, in good order. */
const put = (w: World, f: number, cell: number): void => {
  const c = w.formations.cols;
  c.x[f] = (cell % w.cells.w) + 0.5;
  c.y[f] = Math.floor(cell / w.cells.w) + 0.5;
  c.moving[f] = 0;
  c.engaged[f] = 0;
  c.retreat[f] = 0;
  c.home[f] = 0;
  c.org[f] = 1;
  w.paths.delete(f);
  w.playerOrders.delete(f);
};
/** Whether a cell of `nation`'s touches `cell` as the territory system has it (`frontNeighbours`). */
const touches = (w: World, cell: number, nation: number): boolean => frontNeighbours(w, cell, []).some((a) => w.cells.controller[a] === nation);
/** A land formation of `nation` that is none of `used`, then added to it. */
const formationOf = (w: World, nation: number, used: number[]): number => {
  const c = w.formations.cols;
  let f = 0;
  w.formations.forEach((g) => {
    if (f === 0 && !used.includes(g) && c.nation[g] === nation && w.rules?.templates[c.template[g]!]?.domain === Domain.land && !w.offLand(g) && !w.heroes.has(g)) f = g;
  });
  expect(f, `a land formation of nation ${nation}`).toBeGreaterThan(0);
  used.push(f);
  return f;
};
/** The places of the land formations ashore, and whether none is within 5 cells of a cell (`lonely`). */
const lonelyOf = (w: World): ((cell: number) => boolean) => {
  const c = w.formations.cols;
  const W = w.cells.w;
  const at: [number, number][] = [];
  w.formations.forEach((g) => {
    if (w.rules?.templates[c.template[g]!]?.domain === Domain.land && !w.offLand(g)) at.push([c.x[g]!, c.y[g]!]);
  });
  return (cell) => at.every(([x, y]) => Math.hypot(x - (cell % W) - 0.5, y - Math.floor(cell / W) - 0.5) > 5);
};
/** The cells between two cells, by the larger of the two offsets (as the territory system's reach is). */
const cellDistance = (W: number, a: number, b: number): number => Math.max(Math.abs((a % W) - (b % W)), Math.abs(Math.floor(a / W) - Math.floor(b / W)));
/** `marchTo`, ordered as before the hold began where `asBefore` (R236: no way over a held foe's land). */
const orderMarch = (w: World, f: number, target: number, asBefore: boolean): boolean => {
  TRACK_PROBE.holdsOff = asBefore;
  try {
    return marchTo(w, f, (target % w.cells.w) + 0.5, Math.floor(target / w.cells.w) + 0.5);
  } finally {
    TRACK_PROBE.holdsOff = false;
  }
};

// ROADMAP R244a (ADR-1171; found after R243, `.cache/r243/arrows244.ts`; taken first by the user: ADR-1170). The
// territory system takes a cell for the holder of a cell beside it, at war with the cell's holder and not held off
// from it there, the men of the nations fighting beside that holder counted for it (PLAN 1.42b). The worker asked
// the hold of the march's own nation: a South African division on the Sudan's land, its nation free against Italy and
// the Sudan's front held, pressed on Italian cells under a bold arrow for months, and none of them was ever taken.
// Now an advance is asked as the cell is taken: by the holders beside it on the marcher's side.
describe("a guest's march is an advance as the territory system takes the cell it presses on (ROADMAP R244a)", () => {
  /**
   * A march of a land formation of `nation` (none of `used`, then added) put on a cell of `host`'s land, onto
   * Germany's land `depth` cells on from the German cell beside it: the first German cell of its route
   * (`pressesAt`, whatever may be taken) within a cell of where it stands and one for which `ok`. The cells land, no
   * land formation within 5 cells of them, 7 cells or more from where the marches of `from` stand (then added).
   * `asBefore`: ordered as before the hold began (R236: no way over a held foe's land). The formation, the cell it
   * presses on, and whether the worker calls the march an advance.
   */
  const march = (
    w: World,
    nation: number,
    host: number,
    depth: number,
    used: number[],
    from: number[],
    asBefore: boolean,
    ok: (pressed: number) => boolean,
  ): { f: number; pressed: number; advance: boolean } => {
    const W = w.cells.w;
    const ctl = w.cells.controller;
    const c = w.formations.cols;
    const GER = id('GER');
    const km = kmPerCell(W);
    const lonely = lonelyOf(w);
    const dist = (a: number, b: number): number => cellDistance(W, a, b);
    const land = (cell: number, holder: number): boolean => ctl[cell] === holder && isLand(w.cells.terrain[cell]!);
    const f = formationOf(w, nation, used);
    for (let y = BOX.y0; y <= BOX.y1; y++) {
      for (let x = BOX.x0; x <= BOX.x1; x++) {
        const p = y * W + x;
        if (!land(p, host) || !lonely(p) || from.some((q) => dist(p, q) < 7)) continue;
        for (const q of [p - 1, p + 1, p - W, p + W]) {
          const t = q + (q - p) * depth;
          if (!land(q, GER) || !lonely(q) || !land(t, GER)) continue;
          put(w, f, p);
          if (!orderMarch(w, f, t, asBefore)) continue;
          const path = w.paths.get(f)!;
          const k = pressesAt(path, c.pathStep[f]!, c.x[f]!, c.y[f]!, nation, W, ADVANCE_REACH_KM / km, (cell) => ctl[cell]!, (a, b) => w.wars.atWar(a, b));
          if (k < 0 || ctl[path[k]!] !== GER || dist(p, path[k]!) > 1 || !ok(path[k]!)) continue;
          from.push(p);
          return { f, pressed: path[k]!, advance: advancing(w, [f], km).has(f) };
        }
      }
    }
    throw new Error(`no march of nation ${nation} from nation ${host}'s land onto Germany's for the case`);
  };

  // Swept (ADR-829): two seeds, the target 1 and 3 cells into Germany's land, the front with Czechoslovakia held or not.
  for (const seed of [SEED_1938H, 7]) {
    for (const depth of [1, 3]) {
      it(`a march on an ally's frozen front, its nation free, is none; on an ally's fought front, its nation held off, one (seed ${seed}, ${depth} cells in)`, () => {
        const sim = still([WAR2, HOLD_CZS], seed);
        const w = sim.world;
        const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
        expect(w.holds(GER, CZS) && !w.holds(GER, POL) && w.wars.together(POL, CZS, GER)).toBe(true);
        const used: number[] = [];
        const from: number[] = [];
        const czOnly = (cell: number): boolean => touches(w, cell, CZS) && !touches(w, cell, POL);
        const plOnly = (cell: number): boolean => touches(w, cell, POL) && !touches(w, cell, CZS);
        // A Polish division on Czechoslovakia's land, before a German cell that of its side only Czechoslovakia's
        // touch, held off from Germany: no advance (before R244a one: its own nation is free). Ordered as before the hold:
        // since R265b no way is made over that border.
        const frozen = march(w, POL, CZS, depth, used, from, true, czOnly);
        expect(frozen.advance, "the Polish guest at Czechoslovakia's frozen line is an advance").toBe(false);
        // A Czechoslovak division on Poland's land, before a German cell that of its side only Poland's touch, free
        // against Germany (ordered as before the hold): an advance (before R244a none: its own nation is held off).
        const fought = march(w, CZS, POL, depth, used, from, true, plOnly);
        expect(fought.advance, "the Czechoslovak guest at Poland's fought front is an advance").toBe(true);
        // The hosts' own marches as before (R235): from Czechoslovakia's land none, from Poland's one.
        expect(march(w, CZS, CZS, depth, used, from, true, czOnly).advance, "a Czechoslovak march from Czechoslovakia's land is an advance").toBe(false);
        expect(march(w, POL, POL, depth, used, from, false, plOnly).advance, "a Polish march from Poland's land is an advance").toBe(true);
        // As the territory system has it, two holds' hours on, the others' marches taken back: the cell the Polish
        // guest presses on is Germany's still, and it has halted before it (R265b), no advance; the one by the Czechoslovak guest is
        // taken, for Poland.
        for (const g of used) {
          if (g === frozen.f) continue;
          w.formations.cols.moving[g] = 0;
          w.paths.delete(g);
        }
        for (let h = 0; h < 2 * holdHours(w) + 2; h++) sim.step(1, quiet);
        expect(w.cells.controller[frozen.pressed], "the cell at Czechoslovakia's frozen line").toBe(GER);
        expect(waitsForFront(w, frozen.f), 'the Polish guest waits before it (R265b: its march ends at the closed border)').toBe(false);
        expect(advancing(w, [frozen.f], kmPerCell(w.cells.w)).has(frozen.f), 'the Polish guest is an advance').toBe(false);
        expect(w.cells.controller[fought.pressed], "the cell at Poland's fought front").toBe(POL);
      }, 300_000);
    }
    it(`with no hold the same guests' marches are advances, as in any war (seed ${seed})`, () => {
      const w = still([WAR2], seed).world;
      const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
      expect(w.holds(GER, CZS) || w.holds(GER, POL)).toBe(false);
      const used: number[] = [];
      const from: number[] = [];
      const czOnly = (cell: number): boolean => touches(w, cell, CZS) && !touches(w, cell, POL);
      const plOnly = (cell: number): boolean => touches(w, cell, POL) && !touches(w, cell, CZS);
      expect(march(w, POL, CZS, 1, used, from, false, czOnly).advance, "the Polish guest on Czechoslovakia's land").toBe(true);
      expect(march(w, CZS, POL, 1, used, from, false, plOnly).advance, "the Czechoslovak guest on Poland's land").toBe(true);
    }, 300_000);
  }
});

// ROADMAP R244c (found after R244a's push by its own probe, `.cache/r244a/leak.ts`). A route steps corner-wise too
// (8-way, no corner cut), and may come to the foe's cell from a cell of its side that touches it at a corner alone: no
// cell of its side then touches the cell it presses on, and R244a asked it of the march's own nation, as for a landing.
// In the replay Finland's divisions on German-held ground before the Soviet Union's, Germany's front with it held and
// Finland's free, were drawn advancing on 34 days of August and September 1944, and none of those cells was taken. Now
// it is asked of the holder of the cell the route comes from, where that holder is of the march's side (its own
// nation, or one it fights the foe beside); else of its own nation.
describe("a march that comes to the foe's cell corner-wise is asked of the holder of the cell it comes from (ROADMAP R244c)", () => {
  /** The corners of a cell (dx, dy) a march comes off it at, in the order tried; the box has none to the south-east. */
  const CORNERS: readonly (readonly [number, number])[] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  /**
   * A march of a land formation of `nation` (none of `used`, then added) put on a cell `p` of `host`'s land in the box,
   * corner-wise onto Germany's: to the cell `depth` cells on, diagonally, from the German cell `q` at a corner of `p`
   * (of `corners`, in order). The two cells between `p` and `q` German land, and `q` touched by no cell of Poland's
   * or Czechoslovakia's (`frontNeighbours`): no cell of the march's side touches the cell it presses on. Its route
   * comes to `q` from `p`, `q` the first German cell of it (`pressesAt`, whatever may be taken). `apart`: no Polish cell
   * within 5 cells of `q`, so that in a few holds' hours the front does not come round to it. The cells lonely (no land
   * formation within 5 cells), 7 or more from where the marches of `from` stand (then added). `asBefore`: ordered as
   * before the hold began (R236). The formation, the cells, the corner, and whether the worker calls it an advance.
   */
  const cornerMarch = (
    w: World,
    nation: number,
    host: number,
    depth: number,
    used: number[],
    from: number[],
    asBefore: boolean,
    corners: readonly (readonly [number, number])[] = CORNERS,
    apart = false,
  ): { f: number; p: number; pressed: number; corner: readonly [number, number]; advance: boolean } => {
    const W = w.cells.w;
    const ctl = w.cells.controller;
    const c = w.formations.cols;
    const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
    const km = kmPerCell(W);
    const lonely = lonelyOf(w);
    const land = (cell: number, holder: number): boolean => ctl[cell] === holder && isLand(w.cells.terrain[cell]!);
    const nearPoland = (cell: number): boolean => {
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (ctl[cell + dy * W + dx] === POL) return true;
      return false;
    };
    const f = formationOf(w, nation, used);
    for (const corner of corners) {
      const [dx, dy] = corner;
      const step = dx + dy * W;
      for (let y = BOX.y0; y <= BOX.y1; y++) {
        for (let x = BOX.x0; x <= BOX.x1; x++) {
          const p = y * W + x;
          const q = p + step;
          if (!land(p, host) || !land(q, GER) || !land(p + dx, GER) || !land(p + dy * W, GER) || !land(q + step * depth, GER)) continue;
          if (touches(w, q, POL) || touches(w, q, CZS) || (apart && nearPoland(q))) continue;
          if (!lonely(p) || !lonely(q) || from.some((r) => cellDistance(W, p, r) < 7)) continue;
          put(w, f, p);
          if (!orderMarch(w, f, q + step * depth, asBefore)) continue;
          const path = w.paths.get(f)!;
          const k = pressesAt(path, c.pathStep[f]!, c.x[f]!, c.y[f]!, nation, W, ADVANCE_REACH_KM / km, (cell) => ctl[cell]!, (a, b) => w.wars.atWar(a, b));
          if (k < 1 || path[k] !== q || path[k - 1] !== p) continue;
          from.push(p);
          return { f, p, pressed: q, corner, advance: advancing(w, [f], km).has(f) };
        }
      }
    }
    throw new Error(`no march of nation ${nation} corner-wise from nation ${host}'s land onto Germany's (corners ${corners.map((k) => k.join(',')).join(' ')})`);
  };
  /** The case's own checks of where a march stands and presses: corner-wise, and no cell of its side beside the cell. */
  const cornerWise = (w: World, m: { p: number; pressed: number }): void => {
    const W = w.cells.w;
    const [POL, CZS] = [id('POL'), id('CZS')];
    expect([Math.abs((m.pressed % W) - (m.p % W)), Math.abs(Math.floor(m.pressed / W) - Math.floor(m.p / W))], 'the cell pressed on is at a corner of the one come from').toEqual([1, 1]);
    expect(touches(w, m.pressed, POL) || touches(w, m.pressed, CZS), 'a cell of Poland or Czechoslovakia beside the one pressed on').toBe(false);
  };

  // Swept (ADR-829): two seeds, the target 1 and 3 cells into Germany's land.
  for (const seed of [SEED_1938H, 7]) {
    for (const depth of [1, 3]) {
      it(`corner-wise from a held host's land a guest's march is none, its nation free; from a fought host's, one, its nation held off (seed ${seed}, ${depth} cells in)`, () => {
        const sim = still([WAR2, HOLD_CZS], seed);
        const w = sim.world;
        const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
        expect(w.holds(GER, CZS) && !w.holds(GER, POL) && w.wars.together(POL, CZS, GER)).toBe(true);
        const used: number[] = [];
        const from: number[] = [];
        // A Polish division at a corner of Czechoslovakia's land, held off from Germany: no advance (before R244c one,
        // asked of its own nation, which is free).
        const frozen = cornerMarch(w, POL, CZS, depth, used, from, true, CORNERS, true);
        cornerWise(w, frozen);
        expect(frozen.advance, "the Polish guest corner-wise from Czechoslovakia's held land is an advance").toBe(false);
        // A Czechoslovak division at a corner of Poland's land, free against Germany (ordered as before the hold): an
        // advance (before R244c none, asked of its own nation, which is held off).
        const fought = cornerMarch(w, CZS, POL, depth, used, from, true);
        cornerWise(w, fought);
        expect(fought.advance, "the Czechoslovak guest corner-wise from Poland's fought land is an advance").toBe(true);
        // The hosts' own corner-wise marches as before: from Czechoslovakia's land none, from Poland's one.
        const czs = cornerMarch(w, CZS, CZS, depth, used, from, true);
        const pol = cornerMarch(w, POL, POL, depth, used, from, false);
        cornerWise(w, czs);
        cornerWise(w, pol);
        expect(czs.advance, "a Czechoslovak march corner-wise from Czechoslovakia's land is an advance").toBe(false);
        expect(pol.advance, "a Polish march corner-wise from Poland's land is an advance").toBe(true);
        // As the territory system has it, the others' marches taken back: the cell the Polish guest presses on is
        // Germany's still when the one at Poland's corner has been taken for Poland (a cell between first, then it),
        // and the Polish guest has halted before it (R265b), no advance.
        for (const g of used) {
          if (g === frozen.f || g === fought.f) continue;
          w.formations.cols.moving[g] = 0;
          w.paths.delete(g);
        }
        const cap = 6 * holdHours(w);
        let h = 0;
        while (h < cap && w.cells.controller[fought.pressed] !== POL) {
          sim.step(1, quiet);
          h++;
        }
        expect(w.cells.controller[fought.pressed], `the cell at Poland's corner, ${h} hours on`).toBe(POL);
        expect(w.cells.controller[frozen.pressed], `the cell at Czechoslovakia's corner, ${h} hours on`).toBe(GER);
        expect(waitsForFront(w, frozen.f), 'the Polish guest waits before it (R265b: its march ends at the closed border)').toBe(false);
        expect(advancing(w, [frozen.f], kmPerCell(w.cells.w)).has(frozen.f), 'the Polish guest is an advance').toBe(false);
      }, 300_000);
    }
    it(`each corner a march comes off at, the same: from a held host's land none, from a fought host's one (seed ${seed})`, () => {
      const [POL, CZS] = [id('POL'), id('CZS')];
      for (const corner of CORNERS.slice(0, 3)) {
        // A world of its own for each corner: the box has few lonely corners of each, some near each other.
        const w = still([WAR2, HOLD_CZS], seed).world;
        const used: number[] = [];
        const from: number[] = [];
        const frozen = cornerMarch(w, POL, CZS, 1, used, from, true, [corner]);
        const fought = cornerMarch(w, CZS, POL, 1, used, from, true, [corner]);
        cornerWise(w, frozen);
        cornerWise(w, fought);
        expect(frozen.advance, `the Polish guest at Czechoslovakia's corner ${corner.join(', ')}`).toBe(false);
        expect(fought.advance, `the Czechoslovak guest at Poland's corner ${corner.join(', ')}`).toBe(true);
      }
    }, 300_000);
    it(`with no hold the same guests' marches corner-wise are advances, as in any war (seed ${seed})`, () => {
      const w = still([WAR2], seed).world;
      const [POL, CZS] = [id('POL'), id('CZS')];
      const used: number[] = [];
      const from: number[] = [];
      const guest = cornerMarch(w, POL, CZS, 1, used, from, false);
      const other = cornerMarch(w, CZS, POL, 1, used, from, false);
      cornerWise(w, guest);
      cornerWise(w, other);
      expect(guest.advance, "the Polish guest corner-wise from Czechoslovakia's land").toBe(true);
      expect(other.advance, "the Czechoslovak guest corner-wise from Poland's land").toBe(true);
    }, 300_000);
    // On the foe's own land (a formation the front went past, one whose beachhead was taken back), no cell of its side
    // near: the cell its route comes from is the foe's, and the march is asked of its own nation, as before (R235).
    it(`from the foe's own land asked of its own nation, as before: free, one; held off, none (seed ${seed})`, () => {
      const w = still([WAR2, HOLD_CZS], seed).world;
      const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
      const W = w.cells.w;
      const ctl = w.cells.controller;
      const c = w.formations.cols;
      const km = kmPerCell(W);
      const lonely = lonelyOf(w);
      const land = (cell: number): boolean => ctl[cell] === GER && isLand(w.cells.terrain[cell]!);
      /** No Polish or Czechoslovak cell within 6 cells. */
      const deep = (cell: number): boolean => {
        for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (ctl[cell + dy * W + dx] === POL || ctl[cell + dy * W + dx] === CZS) return false;
        return true;
      };
      const used: number[] = [];
      const from: number[] = [];
      for (const [nation, asBefore, advance] of [[POL, false, true], [CZS, true, false]] as const) {
        const f = formationOf(w, nation, used);
        let found = false;
        for (let y = BOX.y0; y <= BOX.y1 && !found; y++) {
          for (let x = BOX.x0; x <= BOX.x1 && !found; x++) {
            const p = y * W + x;
            if (!land(p) || !land(p + 3) || !deep(p) || !lonely(p) || from.some((r) => cellDistance(W, p, r) < 7)) continue;
            put(w, f, p);
            if (!orderMarch(w, f, p + 3, asBefore)) continue;
            const path = w.paths.get(f)!;
            const k = pressesAt(path, c.pathStep[f]!, c.x[f]!, c.y[f]!, nation, W, ADVANCE_REACH_KM / km, (cell) => ctl[cell]!, (a, b) => w.wars.atWar(a, b));
            if (k !== c.pathStep[f]! + 1 || path[k - 1] !== p) continue;
            expect(touches(w, path[k]!, POL) || touches(w, path[k]!, CZS), 'a cell of its side beside the one pressed on').toBe(false);
            expect(ctl[path[k - 1]!], 'the cell come from').toBe(GER);
            expect(advancing(w, [f], km).has(f), `a march of nation ${nation} from Germany's land`).toBe(advance);
            from.push(p);
            found = true;
          }
        }
        expect(found, `a march of nation ${nation} from deep in Germany's land`).toBe(true);
      }
    }, 300_000);
  }
});
