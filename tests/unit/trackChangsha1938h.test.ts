import { describe, expect, it } from 'vitest';
import { playerHeld } from '../../src/sim/ai/layers';
import type { TimelineEvent } from '../../src/sim/data/schemas';
import { project } from '../../src/sim/data/projection';
import { dayOfIso } from '../../src/shared/calendar';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { FIGHT_DAYS } from '../../src/sim/track';
import { Domain, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R248c (ADR-1183; found by R248a's census). The timeline set four Japanese divisions down at Yueyang on 8 June
// 1944 and four Chinese at Changsha, 134 km apart, and left the rest to the planners: Japan's takes the nearest cells round
// its landing place, China's sent the garrison off once the stage's window opened. They had met by chance, on
// the way to the beachhead at Hong Kong that R248a took away. Now the two divisions that took the city are set down before
// it on 14 June, in contact with its garrison, and the garrison is kept in it to the stage's hour. Told by the events run
// on a world, in their order.

type Of<K extends TimelineEvent['kind']> = Extract<TimelineEvent, { kind: K }>;
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
const [JAP, CHI] = [id('JAP'), id('CHI')];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};

const events = TIMELINE_1938H.events;
const STAGE = events.find((e): e is Of<'occupy'> => e.kind === 'occupy' && e.note === 'Ichigo: Changsha')!;
/** The stage's ring, and a point in it. */
const [LON, LAT] = [STAGE.ring.map((p) => p[0]), STAGE.ring.map((p) => p[1])];
const inside = ([lon, lat]: readonly [number, number]): boolean => lon > Math.min(...LON) && lon < Math.max(...LON) && lat > Math.min(...LAT) && lat < Math.max(...LAT);
/** The armies the timeline sets down in the stage's land in the three weeks before it. */
const ARMIES = events.filter((e): e is Of<'forces'> => e.kind === 'forces' && (e.nation === 'JAP' || e.nation === 'CHI') && e.date <= STAGE.date && dayOfIso(e.date) > dayOfIso(STAGE.date) - 21 && inside(e.at));
/** China's front held, as from the start of the replay. */
const HELD = events.filter((e): e is Of<'hold'> => e.kind === 'hold' && e.date === '1938-01-01' && e.sides.some((s) => s.includes('CHI')));
/** The days of June 1944 told in January 1938, the first of them its 3rd. */
const FIRST = dayOfIso('1944-06-01') - 2;
const day = (iso: string): string => `1938-01-${String(dayOfIso(iso) - FIRST + 1).padStart(2, '0')}`;
const tickOf = (iso: string): number => (dayOfIso(iso) - FIRST) * 24;

/** The world of the events, three hours in. */
function world(ai: boolean): Sim {
  const told = [...ARMIES.map((e) => ({ ...e, date: day(e.date), ...(e.kept ? { kept: day(e.kept) } : {}) })), { ...STAGE, date: day(STAGE.date) }];
  const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(SIZE_1938.w) }, { events: [...HELD, ...told] });
  sim.step(3, quiet);
  expect(sim.world.holds(JAP, CHI)).toBe(true);
  sim.world.settings.aiEnabled = ai;
  return sim;
}
/** A nation's formations set down by the timeline by now: those not there at the start. */
function arrived(w: World, start: ReadonlySet<number>, nation: number): number[] {
  const c = w.formations.cols;
  const out: number[] = [];
  w.formations.forEach((f) => {
    if (!start.has(f) && c.nation[f] === nation && w.rules?.templates[c.template[f]!]?.domain === Domain.land) out.push(f);
  });
  return out;
}
const formations = (w: World): Set<number> => {
  const out = new Set<number>();
  w.formations.forEach((f) => out.add(f));
  return out;
};
/** How far formation `f` stands from a place, in cells. */
function cellsFrom(w: World, f: number, [lon, lat]: readonly [number, number]): number {
  const [u, v] = project(lon, lat);
  return Math.hypot(w.formations.cols.x[f]! - u * w.cells.w, w.formations.cols.y[f]! - v * w.cells.h);
}

describe('Changsha, June 1944 (ROADMAP R248c)', () => {
  it('the armies meet by the timeline alone: in a fight from 14 June to the hour of the stage, no planner ordering them', () => {
    const sim = world(false);
    const w = sim.world;
    const start = formations(w);
    const c = w.formations.cols;
    const open = tickOf(STAGE.date) - FIGHT_DAYS * 24;
    const samples: string[] = [];
    let both = 0;
    while (sim.tick < tickOf(STAGE.date)) {
      sim.step(1, quiet);
      if (sim.tick < open || sim.tick % 6 !== 0) continue;
      const fights = (n: number): number => arrived(w, start, n).filter((f) => c.engaged[f] === 1).length;
      const [j, k] = [fights(JAP), fights(CHI)];
      if (j > 0 && k > 0) both++;
      samples.push(`${j}/${k}`);
    }
    // Every six hours from the window's opening to the stage's hour; those before 14 June's arrival and in its own hour have none.
    expect(samples.length).toBe(FIGHT_DAYS * 4 + 1);
    expect({ both: both >= 16, atTheHour: samples.at(-1) !== '0/0', samples: samples.join(' ') }).toMatchObject({ both: true, atTheHour: true });
    expect(w.track!.ended).toBe(false);
  });

  it('the garrison stays in the city to the hour of the stage, the planners at work', () => {
    const sim = world(true);
    const w = sim.world;
    const start = formations(w);
    const city = ARMIES.find((e) => e.nation === 'CHI')!.at;
    sim.step(tickOf('1944-06-02') - sim.tick, quiet);
    const garrison = arrived(w, start, CHI).filter((f) => cellsFrom(w, f, city) < 1);
    expect(garrison.length).toBe(ARMIES.find((e) => e.nation === 'CHI')!.count);
    const gone: string[] = [];
    while (sim.tick < tickOf(STAGE.date) - 1) {
      sim.step(1, quiet);
      if (sim.tick % 24 !== 0) continue;
      const there = garrison.filter((f) => w.formations.has(f) && cellsFrom(w, f, city) < 1.5);
      const kept = there.filter((f) => playerHeld(w, f));
      if (kept.length < garrison.length) gone.push(`${sim.tick / 24 + FIRST - dayOfIso('1944-06-01') + 1} June: ${there.length} of ${garrison.length} there, ${kept.length} kept`);
    }
    expect(gone).toEqual([]);
  });

  it('the stage’s land is Japan’s at its hour, and the garrison on it is set down behind the new line', () => {
    const sim = world(false);
    const w = sim.world;
    const start = formations(w);
    const city = ARMIES.find((e) => e.nation === 'CHI')!.at;
    sim.step(tickOf(STAGE.date) - sim.tick, quiet);
    const garrison = arrived(w, start, CHI);
    expect(garrison.filter((f) => cellsFrom(w, f, city) < 1.5).length).toBeGreaterThanOrEqual(3);
    sim.step(2, quiet);
    const [u, v] = project(...city);
    expect(w.cells.controller[Math.floor(v * w.cells.h) * w.cells.w + Math.floor(u * w.cells.w)]).toBe(JAP);
    const { x, y } = w.formations.cols;
    for (const f of garrison) {
      if (!w.formations.has(f)) continue;
      expect(w.cells.controller[Math.floor(y[f]!) * w.cells.w + Math.floor(x[f]!)], `formation ${f}`).toBe(CHI);
      expect(w.playerOrders.has(f), `formation ${f} kept on`).toBe(false);
    }
  });
});
