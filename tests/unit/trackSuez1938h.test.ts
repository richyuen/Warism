import { describe, expect, it } from 'vitest';
import { Terrain } from '../../src/shared/terrain';
import type { TimelineEvent } from '../../src/sim/data/schemas';
import { forEachCellInRing } from '../../src/sim/data/ownership';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R248b (ADR-1181; found by the checker's `taken`). The timeline gave Israel the Sinai on 2 November 1956 and Britain
// Port Said on the 6th, and held the fronts from the ceasefire of the 7th: in the days between, Egypt's army walked back
// over 23 cells of the Sinai and both of Port Said's, and had them for the four months of the hold. Now the stages' land is
// the ceasefire's, Egypt's army set down behind its line; and Britain and France leave the war as their last troops leave
// Port Said (22 December), where a boat under way for it landed in the New Year. Told by the events run on a world, in
// their order.

type Of<K extends TimelineEvent['kind']> = Extract<TimelineEvent, { kind: K }>;
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
const [ISR, EGY, ENG, FRA] = [id('ISR'), id('EGY'), id('ENG'), id('FRA')];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};

const events = TIMELINE_1938H.events;
/** Egypt's release and Israel's birth, on the first days of January 1938. */
const BEFORE: TimelineEvent[] = [
  ...events.filter((e) => e.kind === 'release' && e.subject === 'EGY').map((e) => ({ ...e, date: '1938-01-01' })),
  ...events.filter((e) => e.kind === 'born' && e.nation === 'ISR').map((e) => ({ ...e, date: '1938-01-02' })),
];
/** The days of Suez, and the day of January 1938 each is told on here. */
const DAYS: Readonly<Record<string, number>> = { '1956-10-29': 4, '1956-10-31': 6, '1956-11-02': 8, '1956-11-06': 12, '1956-11-07': 13, '1956-12-22': 20, '1957-03-08': 28 };
const names = (e: TimelineEvent): boolean => e.date in DAYS && JSON.stringify(e).includes('"EGY"');
const SUEZ = events.filter(names);
const day = (n: number): string => `1938-01-${String(n).padStart(2, '0')}`;
const stage = (date: string): Of<'occupy'> => SUEZ.find((e): e is Of<'occupy'> => e.kind === 'occupy' && e.date === date)!;

/** The world of the events, its AI off, at the hour before those of `date`. */
function eve(date: string): Sim {
  const sim = new Sim(
    { scenario: '1938h', seed: SEED_1938H, assets: assets1938(SIZE_1938.w) },
    { events: [...BEFORE, ...SUEZ.map((e) => ({ ...e, date: day(DAYS[e.date]!), ...(e.kind === 'hold' ? { until: day(DAYS[e.until]!) } : {}) }) as TimelineEvent)] },
  );
  sim.step(3, quiet);
  sim.world.settings.aiEnabled = false;
  sim.step((DAYS[date]! - 1) * 24 - sim.tick, quiet);
  return sim;
}
/** The land cells of a stage's ring that Egypt owns. */
function landOf(w: World, date: string): number[] {
  const out: number[] = [];
  forEachCellInRing(stage(date).ring, w.cells.w, w.cells.h, (c) => {
    if (w.cells.terrain[c]! >= Terrain.Plains && w.cells.owner[c] === EGY) out.push(c);
  });
  return out;
}
const cellOf = (w: World, f: number): number => Math.floor(w.formations.cols.y[f]!) * w.cells.w + Math.floor(w.formations.cols.x[f]!);
/** Egypt's land formations, put on the cells given in turn. */
function put(w: World, cells: readonly number[]): number[] {
  const c = w.formations.cols;
  const out: number[] = [];
  w.formations.forEach((f) => {
    if (c.nation[f] === EGY && w.rules?.templates[c.template[f]!]?.domain === Domain.land && !w.offLand(f)) out.push(f);
  });
  out.forEach((f, k) => {
    [c.x[f], c.y[f]] = w.cellPoint(cells[k % cells.length]!);
    c.moving[f] = 0;
    c.home[f] = 0;
    w.paths.delete(f);
  });
  return out;
}
const tally = (w: World, cells: readonly number[]): Record<string, number> => {
  const m: Record<string, number> = {};
  for (const c of cells) {
    const t = TAGS_1938H[w.cells.controller[c]! - 1] ?? '-';
    m[t] = (m[t] ?? 0) + 1;
  }
  return m;
};

describe('Suez, 1956 (ROADMAP R248b)', () => {
  it('the ceasefire’s land is the stages’, whatever Egypt took back of it in the days between, and Egypt’s army off it', () => {
    // How much of the Sinai Egypt has back in the hour before the ceasefire: none, the 23 cells of the replay's, half, all.
    for (const back of [0, 23, 95, Infinity]) {
      const sim = eve('1956-11-07');
      const w = sim.world;
      const sinai = landOf(w, '1956-11-02');
      const port = landOf(w, '1956-11-06').filter((c) => !sinai.includes(c));
      expect([sinai.length, port.length]).toEqual([192, 2]);
      for (const c of [...sinai.slice(0, back), ...(back > 0 ? port : [])]) w.setController(c, EGY);
      const army = put(w, back > 0 ? [...port, ...sinai.slice(0, back)] : [sinai[0]!]);
      expect(army.length).toBeGreaterThanOrEqual(1);
      sim.step(3, quiet);
      expect([back, tally(w, sinai), tally(w, port)]).toEqual([back, { ISR: 192 }, { ENG: 2 }]);
      expect(w.holds(ISR, EGY)).toBe(true);
      expect(w.holds(ENG, EGY)).toBe(true);
      const land = new Set([...sinai, ...port]);
      for (const f of army) if (w.formations.has(f)) expect(land.has(cellOf(w, f)), `${back} cells back`).toBe(false);
    }
  });

  it('Britain and France leave the war on 22 December, Port Said Egypt’s; Israel’s goes on, held, to 8 March 1957', () => {
    const sim = eve('1956-12-22');
    const w = sim.world;
    const sinai = landOf(w, '1956-11-02');
    const port = landOf(w, '1956-11-06').filter((c) => !sinai.includes(c));
    expect([w.wars.atWar(ENG, EGY), w.wars.atWar(FRA, EGY), w.wars.atWar(ISR, EGY)]).toEqual([true, true, true]);
    for (const c of port) w.setController(c, ENG);
    sim.step(2, quiet);
    expect([w.wars.atWar(ENG, EGY), w.wars.atWar(FRA, EGY), w.wars.atWar(ISR, EGY)]).toEqual([false, false, true]);
    expect(w.wars.list.some((x) => x.sides.some((s, k) => s.includes(EGY) && x.sides[1 - k]!.some((n) => n !== ISR)))).toBe(false);
    expect(w.holds(ISR, EGY)).toBe(true);
    expect(tally(w, port)).toEqual({ EGY: 2 });
    expect(tally(w, sinai)).toEqual({ ISR: 192 });
    sim.step((DAYS['1957-03-08']! - 1) * 24 - sim.tick + 1, quiet);
    expect(w.wars.atWar(ISR, EGY)).toBe(false);
    expect(tally(w, sinai)).toEqual({ EGY: 192 });
    expect(tally(w, port)).toEqual({ EGY: 2 });
  });
});
