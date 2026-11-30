import { afterEach, describe, expect, it } from 'vitest';
import { kmPerCell, project } from '../../src/sim/data/projection';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { marchTo } from '../../src/sim/systems/movement';
import { FIGHT_BAND_KM, FIGHT_DAYS, TRACK_PROBE } from '../../src/sim/track';
import { BorderAct, NOWHERE, Domain, FlipCause, type World } from '../../src/sim/world';
import { isLand } from '../../src/shared/terrain';
import { assets1938 } from '../helpers/earth';

// ROADMAP R245 (ADR-1174; found by R243's probe, ADR-1168). A stage's days lift the timeline's holds in its area for
// its taker's side and their foes (R66d). Its side was the taker and the nations on its side of one war's record
// (`Wars.sameSide`), and a nation may fight the same foe in a war of its own: the United States' war with Germany (11
// December 1941) has neither France nor the United Kingdom in it, so in the days of France's stage of September 1944
// British divisions fought the Germans and American ones beside them did not. Now a nation at war with a foe of the
// taker's, and not with the taker, fights that foe there in the stage's days, whatever war they are in; the stage's
// land goes to the taker's side alone, as before.

const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
type Event = TimelineFile['events'][number];
const war = (attackers: string[], defenders: string[]): Event => ({ date: '1938-01-01', kind: 'war', attackers, defenders });
const hold = (...sides: [string[], string[]]): Event => ({ date: '1938-01-01', hour: 1, kind: 'hold', sides, until: '1939-01-01' });
/** The taker's war, and its front held with that of the nation beside it. */
const WAR = war(['GER'], ['POL']);
const HOLD = hold(['GER', 'CZS'], ['POL']);
/**
 * Czechoslovakia's war with the same foe, a record of its own: begun by it, by the foe, or by the foe and another; and,
 * since R247 (ADR-1179), one the timeline has fought beside the taker's, which makes them partners and no taker's side.
 */
const RECORDS: [string, Event][] = [
  ['begun by it', war(['CZS'], ['POL'])],
  ['begun by the foe', war(['POL'], ['CZS'])],
  ['begun by the foe with an ally', war(['POL', 'ROM'], ['CZS'])],
  ["fought beside the taker's", { date: '1938-01-01', kind: 'war', attackers: ['CZS'], defenders: ['POL'], beside: ['CZS', 'GER'] }],
];
/** The record with which each of the other tests is run: a war apart, and one fought beside the taker's. */
const TWO = [RECORDS[0]!, RECORDS[3]!] as const;
const isBeside = (record: Event): boolean => record.kind === 'war' && record.beside !== undefined;
// Western Poland, as the sibling tests have it: a stage of Germany's on 15 January. Its area, the ring's box grown by
// FIGHT_BAND_KM, has the Czech border's west in it and not its east.
const RING: [number, number][] = [[14.0, 54.5], [19.0, 54.5], [19.0, 50.0], [14.0, 50.0]];
const STAGE: Event = { date: '1938-01-15', hour: 1, kind: 'occupy', by: 'GER', of: ['POL'], ring: RING };
const DUE = 14 * 24 + 1;
const OPEN = DUE - FIGHT_DAYS * 24;
/** Six divisions of Poland's come by the timeline: their ids are higher than the Czechs'. */
const ARRIVALS: Event = { date: '1938-01-02', kind: 'forces', nation: 'POL', template: 'infantry_div', count: 6, at: [21.0, 52.2] };
/** The cells of central Europe the tests look in. */
const BOX = { x0: 1085, x1: 1170, y0: 240, y1: 305 };
/** The seeds of the swept cases: the scenario's own and another (ADR-829). */
const SEEDS = [SEED_1938H, 7] as const;

afterEach(() => {
  delete TRACK_PROBE.onLeft;
});

/** The world of `events` on `seed` three hours in with its AI off (the armies stay where they stand), stepped on to `tick`. */
function still(events: Event[], tick: number, seed: number = SEED_1938H): Sim {
  const sim = new Sim({ scenario: '1938h', seed, assets: assets1938(SIZE_1938.w) }, { events });
  sim.step(3, quiet);
  sim.world.settings.aiEnabled = false;
  sim.step(tick - 3, quiet);
  return sim;
}
/** Whether a cell is in the stage's area: the ring's box grown by FIGHT_BAND_KM. */
function areaOf(w: World): (x: number, y: number) => boolean {
  const { w: W, h: H } = w.cells;
  const band = FIGHT_BAND_KM / kmPerCell(W);
  const [u0, v0] = project(14.0, 54.5);
  const [u1, v1] = project(19.0, 50.0);
  return (x, y) => x + 0.5 >= u0 * W - band && x + 0.5 <= u1 * W + band && y + 0.5 >= v0 * H - band && y + 0.5 <= v1 * H + band;
}
/** The land formations of `nation` not aboard, heroes aside, by id. */
function landOf(w: World, nation: number): number[] {
  const out: number[] = [];
  w.formations.forEach((f) => {
    if (w.formations.cols.nation[f] === nation && w.rules?.templates[w.formations.cols.template[f]!]?.domain === Domain.land && !w.offLand(f) && !w.heroes.has(f)) out.push(f);
  });
  return out.sort((a, b) => a - b);
}
/** Whether no cell within `far` of a place is `n`'s. */
const awayFrom = (w: World, n: number, far: number) => (x: number, y: number): boolean => {
  for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx++) if (w.cells.controller[(y + dy) * w.cells.w + x + dx] === n) return false;
  return true;
};
/** Formation `f` put in the middle of `cell`, off any march, in good order. */
function put(w: World, f: number, cell: number): void {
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
}
const cellOf = (w: World, f: number): number => Math.floor(w.formations.cols.y[f]!) * w.cells.w + Math.floor(w.formations.cols.x[f]!);
/** Whether no land formation is within `far` cells of `cell`. */
function lonely(w: World, cell: number, far: number): boolean {
  const c = w.formations.cols;
  let alone = true;
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    if (Math.hypot(c.x[f]! - (cell % w.cells.w) - 0.5, c.y[f]! - Math.floor(cell / w.cells.w) - 0.5) <= far) alone = false;
  });
  return alone;
}
/** Whether a cell is in the stage's ring, whole. */
const inRing = (x: number, y: number): boolean => {
  const [u0, v0] = project(14.0, 54.5);
  const [u1, v1] = project(19.0, 50.0);
  return x >= u0 * SIZE_1938.w && x + 1 <= u1 * SIZE_1938.w && y >= v0 * (SIZE_1938.w / 2) && y + 1 <= v1 * (SIZE_1938.w / 2);
};
/** Two land cells side by side, the first held by `a` and the second by `b`, both where `where` holds, no formation within `far` cells of either. */
function sideBySide(w: World, a: number, b: number, where: (x: number, y: number) => boolean, far = 4): [number, number] {
  const W = w.cells.w;
  const land = (cell: number, holder: number): boolean => w.cells.controller[cell] === holder && isLand(w.cells.terrain[cell]!) && where(cell % W, Math.floor(cell / W));
  for (let y = BOX.y0; y <= BOX.y1; y++) {
    for (let x = BOX.x0; x <= BOX.x1; x++) {
      const p = y * W + x;
      if (!land(p, a) || !lonely(w, p, far)) continue;
      for (const q of [p - 1, p + 1, p - W, p + W]) if (land(q, b) && lonely(w, q, far)) return [p, q];
    }
  }
  throw new Error(`no quiet cells of nations ${a} and ${b} side by side`);
}
/** The hours of the next `hours` in which each of `fs` was in a fight, and the men each lost over them. */
function fought(sim: Sim, fs: number[], hours: number): { hours: number[]; lost: number[] } {
  const before = fs.map((f) => sim.world.formations.cols.strength[f]!);
  const n = fs.map(() => 0);
  for (let h = 0; h < hours; h++) {
    sim.step(1, quiet);
    fs.forEach((f, i) => void (n[i] = n[i]! + (sim.world.formations.has(f) && sim.world.formations.cols.engaged[f] === 1 ? 1 : 0)));
  }
  return { hours: n, lost: fs.map((f, i) => before[i]! - (sim.world.formations.has(f) ? sim.world.formations.cols.strength[f]! : 0)) };
}

/** Whose ground the formation stands on. */
const GROUNDS = ['its own', "the taker's", "the foe's"] as const;
interface Fight {
  name: string;
  /** The nation's formation, its foe's, and the taker's in its cell (-1: none). */
  own: number;
  foe: number;
  taker: number;
}
/** Two fights on each of `grounds`, apart: alone, and beside a formation of the taker's in its cell; its foes `poles`, from the first. */
function fightsOf(w: World, n: number, poles: number[], where: (x: number, y: number) => boolean, grounds: readonly (typeof GROUNDS)[number][] = GROUNDS, far = 4): Fight[] {
  const [GER, POL] = [id('GER'), id('POL')];
  const own = landOf(w, n);
  const germans = landOf(w, GER);
  const out: Fight[] = [];
  for (const ground of grounds) {
    for (const company of [false, true]) {
      const k = out.length;
      const [p, q] = sideBySide(w, ground === 'its own' ? n : ground === "the taker's" ? GER : POL, POL, where, far);
      put(w, own[k]!, p);
      put(w, poles[k]!, q);
      if (company) put(w, germans[k]!, p);
      out.push({ name: `on ${ground} land, ${company ? "a formation of the taker's in its cell" : 'alone'}`, own: own[k]!, foe: poles[k]!, taker: company ? germans[k]! : -1 });
    }
  }
  return out;
}
/** By each fight's name, of the nation's formation, the foe's and the taker's (if any): the hours of the next six in a fight, the men lost. */
function through(sim: Sim, fights: Fight[]): { hours: Record<string, number[]>; lost: Record<string, number[]> } {
  const all = (f: Fight): number[] => [f.own, f.foe, ...(f.taker >= 0 ? [f.taker] : [])];
  const got = fought(sim, fights.flatMap(all), 6);
  const out: { hours: Record<string, number[]>; lost: Record<string, number[]> } = { hours: {}, lost: {} };
  let k = 0;
  for (const f of fights) {
    const m = all(f).length;
    out.hours[f.name] = got.hours.slice(k, k + m);
    out.lost[f.name] = got.lost.slice(k, k + m);
    k += m;
  }
  return out;
}
/** `n` for each formation of each fight: what `through` tells where all, or none, of them fight. */
const each = (fights: Fight[], n: number): Record<string, number[]> => Object.fromEntries(fights.map((f) => [f.name, f.taker >= 0 ? [n, n, n] : [n, n]]));

describe("a stage's days are open to a nation at war with its foe in a war of its own (ROADMAP R245)", () => {
  // Swept: the record of its war, the foe's formation of a lower id than its and of a higher, the seed; in each the hour
  // (the days' first, the middle, the last), the ground and who is with it.
  for (const seed of SEEDS) {
    for (const [name, record] of RECORDS) {
      for (const order of ['lower', 'higher'] as const) {
        it(`its war ${name}, the foe's formation of a ${order} id, seed ${seed}: in the stage's area it fights through the days, as the taker's own`, () => {
          const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
          for (const when of [OPEN + 5, OPEN + 3 * 24 + 11, DUE - 10]) {
            const sim = still([WAR, record, HOLD, ARRIVALS, STAGE], when, seed);
            const w = sim.world;
            expect(w.wars.atWar(CZS, POL) && w.wars.atWar(GER, POL) && !w.wars.atWar(CZS, GER) && !w.wars.inOneWar(CZS, GER), 'two wars, one foe').toBe(true);
            expect(w.wars.sameSide(CZS, GER)).toBe(isBeside(record));
            expect(w.holds(CZS, POL) && w.holds(GER, POL)).toBe(true);
            const poles = order === 'lower' ? landOf(w, POL).slice(0, 6) : landOf(w, POL).slice(-6);
            for (const p of poles) for (const c of landOf(w, CZS).slice(0, 6)) expect(order === 'lower' ? p < c : p > c).toBe(true);
            const fights = fightsOf(w, CZS, poles, areaOf(w));
            for (const f of fights) {
              const [ca, cb] = [cellOf(w, f.own), cellOf(w, f.foe)];
              // The taker's own would fight there (R66d), and so does it.
              expect(w.closed(GER, ca, POL, cb, BorderAct.fight), `${f.name}: the taker's own`).toBe(false);
              expect(w.standsFor(CZS, ca, POL), f.name).toBe(isBeside(record) && w.cells.controller[ca] === GER ? GER : CZS);
            }
            const { hours, lost } = through(sim, fights);
            expect(hours, `the hours of six each was in the fight, hour ${when}`).toEqual(each(fights, 6));
            for (const [k, l] of Object.entries(lost)) expect(Math.min(...l), `${k}, hour ${when}: men lost`).toBeGreaterThan(0);
          }
        }, 300_000);
      }
    }
  }

  for (const [name, record] of TWO) it(`its war ${name}: it is held off as before: before the days and after the stage, in the days outside its area, and through a stage's days that stay shut`, () => {
    const [GER, POL, CZS, HUN] = [id('GER'), id('POL'), id('CZS'), id('HUN')];
    const sim = still([WAR, record, HOLD, STAGE], OPEN - 12);
    const w = sim.world;
    const inArea = areaOf(w);
    // The hours before the days: the taker's own do not fight there either.
    const before = fightsOf(w, CZS, landOf(w, POL), inArea);
    expect(through(sim, before).hours, 'before the days').toEqual(each(before, 0));
    // In the days, at the Czech border east of the area (on its own land, and the foe's).
    sim.step(OPEN + 5 - sim.tick, quiet);
    expect(w.holdsPlan(GER, POL), "the stage's days are open").toBe(false);
    const east = fightsOf(w, CZS, landOf(w, POL), (x, y) => !inArea(x, y) && x > 1138, ['its own', "the foe's"]);
    expect(through(sim, east).hours, 'outside the area').toEqual(each(east, 0));
    // The stage applied (western Poland Germany's): the hold stands again on what is left of Poland in its area (the
    // armies of the west fallen back to it, crowded: none of them fights either).
    sim.step(DUE + 6 - sim.tick, quiet);
    expect(w.track!.next).toBe(w.track!.events.length);
    const after = fightsOf(w, CZS, landOf(w, POL), inArea, GROUNDS, 0);
    expect(through(sim, after).hours, 'after the stage').toEqual(each(after, 0));
    // The same land Hungary's stage, Hungary with no army in its area: its days stay shut (ADR-977), to all. Nor do the men
    // of a nation whose war is fought beside Hungary's count for it (R247: they are no taker's side).
    const beside = isBeside(record) ? ({ ...record, beside: ['CZS', 'HUN'] } as Event) : record;
    const other = still([war(['HUN'], ['POL']), beside, hold(['HUN', 'CZS'], ['POL']), { ...STAGE, by: 'HUN' } as Event], OPEN + 5);
    expect(other.world.wars.sameSide(CZS, HUN)).toBe(isBeside(record));
    expect(other.world.holds(CZS, POL) && other.world.wars.atWar(HUN, POL) && other.world.holdsPlan(HUN, POL), 'shut').toBe(true);
    const shut = fightsOf(other.world, CZS, landOf(other.world, POL), inArea, ['its own', "the foe's"]);
    expect(through(other, shut).hours, 'a stage whose days are shut').toEqual(each(shut, 0));
  }, 300_000);

  it('one at war with the taker too is not let in, nor is a fight with a foe of its own alone', () => {
    const [GER, POL, CZS, HUN] = [id('GER'), id('POL'), id('CZS'), id('HUN')];
    {
      // Hungary at war with both, held off from Poland: a Hungarian on Polish ground in the area does not fight there.
      const sim = still([WAR, war(['HUN'], ['POL']), war(['HUN'], ['GER']), HOLD, hold(['HUN'], ['POL']), STAGE], OPEN + 5);
      const w = sim.world;
      expect(w.wars.atWar(HUN, POL) && w.wars.atWar(HUN, GER)).toBe(true);
      const [p, q] = sideBySide(w, POL, POL, areaOf(w));
      const [h, pole] = [landOf(w, HUN)[0]!, landOf(w, POL)[0]!];
      put(w, h, p);
      put(w, pole, q);
      expect(w.closed(GER, p, POL, q, BorderAct.fight), "the taker's own would fight there").toBe(false);
      expect(fought(sim, [h, pole], 6).hours).toEqual([0, 0]);
    }
    {
      // Czechoslovakia at war with Poland (beside Germany) and held off from Hungary, with which Germany is at peace:
      // in the stage's area it fights the Pole and not the Hungarian.
      const sim = still([WAR, RECORDS[0]![1], war(['CZS'], ['HUN']), HOLD, hold(['CZS'], ['HUN']), STAGE], OPEN + 5);
      const w = sim.world;
      const inArea = areaOf(w);
      expect(w.wars.atWar(CZS, HUN) && !w.wars.atWar(GER, HUN)).toBe(true);
      const [p, q] = sideBySide(w, CZS, CZS, inArea);
      const [c1, c2] = landOf(w, CZS);
      put(w, c1!, p);
      put(w, landOf(w, HUN)[0]!, q);
      const [p2, q2] = sideBySide(w, CZS, POL, inArea);
      put(w, c2!, p2);
      put(w, landOf(w, POL)[0]!, q2);
      expect(fought(sim, [c1!, landOf(w, HUN)[0]!, c2!, landOf(w, POL)[0]!], 6).hours).toEqual([0, 0, 6, 6]);
    }
  }, 300_000);

  for (const [name, record] of TWO) it(`its war ${name}: it takes none of the stage's land in the days; the taker does`, () => {
    const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
    // A stack of ten on the first cell, its foe's one formation beside it on the stage's land, for two days.
    for (const n of [CZS, GER]) {
      const sim = still([WAR, record, HOLD, STAGE], OPEN + 5);
      const w = sim.world;
      const [p, q] = sideBySide(w, n, POL, inRing);
      const pole = landOf(w, POL)[0]!;
      const stack = landOf(w, n).slice(0, 10);
      for (const f of stack) put(w, f, p);
      put(w, pole, q);
      expect(w.cells.owner[q]).toBe(POL);
      expect(w.closed(GER, NOWHERE, POL, q, BorderAct.take), "the taker's own may take it").toBe(false);
      const before = w.cells.controller.slice();
      let fights = 0;
      for (let h = 0; h < 48; h++) {
        for (const f of stack) if (w.formations.has(f)) w.formations.cols.org[f] = 1;
        sim.step(1, quiet);
        if (w.formations.cols.engaged[stack[0]!] === 1) fights++;
      }
      expect(fights, 'hours in the fight').toBeGreaterThan(5);
      let taken = 0;
      for (let c = 0; c < before.length; c++) if (before[c] === POL && w.cells.controller[c] === CZS) taken++;
      expect(taken, "cells of Poland's taken by Czechoslovakia").toBe(0);
      // In a war fought beside the taker's a partner's men push the taker's front, which takes the cell (below).
      expect(w.cells.controller[q], `the cell ${n === GER ? 'the taker' : 'Czechoslovakia'} pressed`).toBe(n === GER || isBeside(record) ? GER : POL);
    }
  }, 300_000);

  it("in a war fought beside the taker's its men push the taker's front, as a partner's do (ADR-50), and the land is the taker's; in a war apart they do not", () => {
    const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
    for (const [name, record] of TWO) {
      const sim = still([WAR, record, HOLD, STAGE], OPEN + 5);
      const w = sim.world;
      // Ten Czechs on Germany's cell, a Pole beside them on the stage's land, no German near.
      const [p, q] = sideBySide(w, GER, POL, inRing);
      const stack = landOf(w, CZS).slice(0, 10);
      for (const f of stack) put(w, f, p);
      put(w, landOf(w, POL)[0]!, q);
      const before = w.cells.controller.slice();
      for (let h = 0; h < 48; h++) {
        for (const f of stack) if (w.formations.has(f)) w.formations.cols.org[f] = 1;
        sim.step(1, quiet);
      }
      const gained = new Map<number, number>();
      for (let c = 0; c < before.length; c++) if (before[c] === POL && w.cells.controller[c] !== POL) gained.set(w.cells.controller[c]!, (gained.get(w.cells.controller[c]!) ?? 0) + 1);
      expect(gained.has(CZS), `${name}: land of Czechoslovakia's`).toBe(false);
      expect(w.cells.controller[q], `${name}: the cell pressed`).toBe(isBeside(record) ? GER : POL);
      // The stage's own land alone.
      for (let c = 0; c < before.length; c++) if (before[c] === POL && w.cells.controller[c] === GER) expect(inRing(c % w.cells.w, Math.floor(c / w.cells.w)), `${name}: in the ring`).toBe(true);
    }
  }, 300_000);

  it("land of its own that the taker takes back in the days is the taker's, as the stage will give it, in a war apart or one fought beside the taker's; its own in the taker's war", () => {
    const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
    const IN_ONE: [string, Event] = ["of the taker's side of one war", { date: '1938-01-01', kind: 'join', nation: 'CZS', beside: 'GER', against: 'POL' }];
    for (const [name, record] of [...TWO, IN_ONE]) {
      const sim = still([WAR, record, HOLD, { ...STAGE, of: ['POL', 'CZS'] } as Event], OPEN + 5);
      const w = sim.world;
      const [p, q] = sideBySide(w, GER, POL, inRing);
      // The cell is Czechoslovakia's, in Poland's hands.
      w.cells.owner[q] = CZS;
      const stack = landOf(w, GER).slice(0, 10);
      for (const f of stack) put(w, f, p);
      put(w, landOf(w, POL)[0]!, q);
      for (let h = 0; h < 48 && w.cells.controller[q] === POL; h++) {
        for (const f of stack) if (w.formations.has(f)) w.formations.cols.org[f] = 1;
        sim.step(1, quiet);
      }
      expect(w.cells.controller[q], `its war ${name}`).toBe(record === IN_ONE[1] ? CZS : GER);
    }
  }, 300_000);

  for (const [name, record] of TWO) it(`its war ${name}: on the foe's ground it is set down behind the line at a day's first hour, in the days and the area too: the taker's own is left there`, () => {
    const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
    const sim = still([WAR, record, HOLD, STAGE], OPEN + 5);
    const w = sim.world;
    const inArea = areaOf(w);
    // No foe near: Czechs on Poland's ground beside the Czech border, one in the area and one east of it, and a German
    // beside the German border in the area. The fight alone is open to Czechoslovakia: it takes no land there and no way
    // of its goes over it (in the replay a Bulgarian division far behind the German line when Bulgaria changed sides, in
    // the area and the days of France's stage of September 1944: five days there without supply, on two seeds of eight).
    const near = (n: number) => (x: number, y: number): boolean => {
      for (let d = 1; d <= 2; d++) for (const p of [(y + d) * w.cells.w + x, y * w.cells.w + x - d]) if (w.cells.controller[p] === n) return true;
      return false;
    };
    const spot = (n: number, where: (x: number, y: number) => boolean): number => sideBySide(w, POL, POL, (x, y) => where(x, y) && near(n)(x, y))[0];
    const [inside, outside] = landOf(w, CZS);
    const [german] = landOf(w, GER);
    // Off the taker's land, where its war is fought beside the taker's: there its men would have the cell the taker's.
    const off = isBeside(record) ? awayFrom(w, GER, 3) : () => true;
    put(w, inside!, spot(CZS, (x, y) => inArea(x, y) && off(x, y)));
    put(w, outside!, spot(CZS, (x, y) => !inArea(x, y) && x > 1138));
    const stays = spot(GER, inArea);
    put(w, german!, stays);
    for (const f of [inside!, outside!, german!]) expect(w.cells.controller[cellOf(w, f)]).toBe(POL);
    const told: number[][] = [];
    TRACK_PROBE.onLeft = (formation, n, holder) => void told.push([formation, n, holder]);
    sim.step(26 - (sim.tick % 24), quiet);
    expect(told).toEqual([[inside, CZS, POL], [outside, CZS, POL]]);
    expect([inside!, outside!].map((f) => w.cells.controller[cellOf(w, f)])).toEqual([CZS, CZS]);
    expect(cellOf(w, german!)).toBe(stays);
  }, 300_000);

  // R252c (found by R252a's proof): as the last, in a fight there and with a march ordered, which the fight holds up. Before,
  // such a march was taken for one that goes by itself, and the formation fought on until the stage.
  for (const seed of SEEDS) {
    for (const [name, record] of TWO) {
      for (const target of ['on into the foe', "to its own land beside it"] as const) {
        it(`its war ${name}: in a fight on the foe's ground, its march ${target} held up by it, it is set down at a day's first hour; the taker's own fights on, seed ${seed}`, () => {
          const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
          const sim = still([WAR, record, HOLD, STAGE], OPEN + 5, seed);
          const w = sim.world;
          const W = w.cells.w;
          const inArea = areaOf(w);
          const near = (n: number, p: number): number => [p - 1, p + 1, p - W, p + W].find((q) => w.cells.controller[q] === n) ?? -1;
          const off = isBeside(record) ? awayFrom(w, GER, 3) : () => true;
          const [czech] = landOf(w, CZS);
          const [german] = landOf(w, GER);
          const poles = landOf(w, POL);
          // Each on a cell of Poland's beside its own land, a Pole in the next.
          const pair = (n: number, f: number, pole: number, where: (x: number, y: number) => boolean): number => {
            const [p, q] = sideBySide(w, POL, POL, (x, y) => inArea(x, y) && where(x, y) && (near(n, y * W + x) >= 0 || near(n, y * W + x - 1) >= 0 || near(n, y * W + x + 1) >= 0 || near(n, (y - 1) * W + x) >= 0 || near(n, (y + 1) * W + x) >= 0));
            const [a, b] = near(n, p) >= 0 ? [p, q] : [q, p];
            put(w, f, a);
            put(w, pole, b);
            return a;
          };
          const at = pair(CZS, czech!, poles[0]!, off);
          const of = pair(GER, german!, poles[1]!, (x, y) => Math.hypot(x - (at % W), y - Math.floor(at / W)) > 8);
          sim.step(2, quiet);
          const to = (n: number, from: number): [number, number] => {
            const k = target === 'on into the foe' ? cellOf(w, n === CZS ? poles[0]! : poles[1]!) : near(n, from);
            return [(k % W) + 0.5, Math.floor(k / W) + 0.5];
          };
          expect(marchTo(w, czech!, ...to(CZS, at))).toBe(true);
          expect(marchTo(w, german!, ...to(GER, of))).toBe(true);
          const told: number[][] = [];
          TRACK_PROBE.onLeft = (formation, n, holder) => void told.push([formation, n, holder]);
          const c = w.formations.cols;
          // To the hour before the day's first: in the fight, the march held up by it.
          while (sim.tick % 24 !== 0) {
            for (const f of [czech!, german!, poles[0]!, poles[1]!]) c.org[f] = 1;
            sim.step(1, quiet);
            expect([czech!, german!].map((f) => [c.engaged[f], c.moving[f], cellOf(w, f)]), `hour ${sim.tick}`).toEqual([[1, 1, at], [1, 1, of]]);
          }
          expect(told).toEqual([]);
          sim.step(1, quiet);
          expect(told).toEqual([[czech, CZS, POL]]);
          expect(w.cells.controller[cellOf(w, czech!)], "the ground it is set down on").not.toBe(POL);
          expect(c.moving[czech!]).toBe(0);
          expect(cellOf(w, german!)).toBe(of);
        }, 300_000);
      }
    }
  }

  it("a guest on the land of a nation beside the taker stands for that nation, and fights as it does", () => {
    const [GER, POL, CZS, HUN] = [id('GER'), id('POL'), id('CZS'), id('HUN')];
    // Czechoslovakia and Hungary together against Poland, in a war apart from Germany's, all three held off from it.
    const sim = still([WAR, war(['CZS', 'HUN'], ['POL']), hold(['GER', 'CZS', 'HUN'], ['POL']), STAGE], OPEN - 12);
    const w = sim.world;
    const [c1, c2] = landOf(w, CZS);
    const [p1, p2] = landOf(w, POL);
    const place = (): [number, number] => {
      const [a, b] = sideBySide(w, CZS, POL, areaOf(w));
      w.setController(a, HUN, false, FlipCause.other);
      put(w, c1!, a);
      put(w, p1!, b);
      expect(w.standsFor(CZS, a, POL), "a guest on Hungary's cell").toBe(HUN);
      return [a, b];
    };
    const [a] = place();
    expect(fought(sim, [c1!, p1!], 6).hours, 'before the days').toEqual([0, 0]);
    w.setController(a, CZS, false, FlipCause.other);
    sim.step(OPEN + 5 - sim.tick, quiet);
    place();
    const [x, y] = sideBySide(w, CZS, POL, areaOf(w));
    put(w, c2!, x);
    put(w, p2!, y);
    expect(w.closed(GER, x, POL, y, BorderAct.fight)).toBe(false);
    expect(fought(sim, [c1!, p1!, c2!, p2!], 6).hours, "in the days: the guest's fight, and one on its own land").toEqual([6, 6, 6, 6]);
  }, 300_000);

  it('a save in the days plays on as the run it came from', () => {
    const [POL, CZS] = [id('POL'), id('CZS')];
    const events = [WAR, RECORDS[0]![1], HOLD, STAGE];
    const a = still(events, OPEN + 5);
    fightsOf(a.world, CZS, landOf(a.world, POL), areaOf(a.world));
    a.step(2, quiet);
    const b = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(SIZE_1938.w) }, { events });
    b.load(a.save());
    a.step(30, quiet);
    b.step(30, quiet);
    expect(b.hash()).toBe(a.hash());
  }, 300_000);
});
