import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { isLand } from '../../src/shared/terrain';
import { project } from '../../src/sim/data/projection';
import type { TimelineEvent } from '../../src/sim/data/schemas';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { HOME_MARCH } from '../../src/sim/systems/movement';
import { Domain, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R247 (ADR-1179; found by R245's count, ADR-1175). Nations on one side of a war are partners (ADR-50): each
// other's ground is not foreign, its network feeds them, its front is theirs. The timeline has the United States' war
// with Germany (11 December 1941) and the Kingdom of Italy's (13 October 1943) as wars of their own, so the United
// States was a stranger in France and in Italy, and Italy in France: idle for a midnight on the ground, the American
// army of France was sent home overseas in mid-September 1944 and stood in Europe no more. Now a `war` event names
// beside whom it is fought (`beside`), and the two sides are of one side; no pair more is at war.

type Kind = TimelineEvent['kind'];
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
const W = SIZE_1938.w;
/** The seeds of the swept cases: the scenario's own and another (ADR-829). */
const SEEDS = [SEED_1938H, 7] as const;
const JAN = (day: number): string => `1938-01-${String(day).padStart(2, '0')}`;
const war = (attackers: string[], defenders: string[], beside?: [string, string]): TimelineEvent => ({ date: JAN(1), kind: 'war', attackers, defenders, ...(beside ? { beside } : {}) });

/** The world of `events` on `seed`, its AI off from the third hour on, stepped to `tick`. */
function still(events: TimelineEvent[], tick: number, seed: number = SEED_1938H): Sim {
  const sim = new Sim({ scenario: '1938h', seed, assets: assets1938(W) }, { events });
  const skipped: number[] = [];
  const keep = (w: World): void => {
    for (let i = 0; i < w.out.events.length; i += 6) if (w.out.events[i + 1] === EventKind.TrackSkipped) skipped.push(w.out.events[i + 3]!);
    quiet(w);
  };
  sim.step(3, keep);
  sim.world.settings.aiEnabled = false;
  sim.step(tick - 3, keep);
  expect(sim.world.track!.next).toBe(events.length);
  expect(skipped.map((k) => events[k - 1]), 'events passed over').toEqual([]);
  return sim;
}
/** The land formations of `n` not aboard and in no fight, heroes aside, by id. */
function landOf(w: World, n: number): number[] {
  const out: number[] = [];
  w.formations.forEach((f) => {
    const c = w.formations.cols;
    if (c.nation[f] === n && w.rules?.templates[c.template[f]!]?.domain === Domain.land && !w.offLand(f) && !w.heroes.has(f) && c.engaged[f] === 0) out.push(f);
  });
  return out.sort((a, b) => a - b);
}
const cellOf = (w: World, f: number): number => Math.floor(w.formations.cols.y[f]!) * w.cells.w + Math.floor(w.formations.cols.x[f]!);
/** Formation `f` put in the middle of `cell`, off any march, with no supply left. */
function put(w: World, f: number, cell: number): void {
  const c = w.formations.cols;
  c.x[f] = (cell % w.cells.w) + 0.5;
  c.y[f] = Math.floor(cell / w.cells.w) + 0.5;
  c.moving[f] = 0;
  c.engaged[f] = 0;
  c.retreat[f] = 0;
  c.home[f] = 0;
  c.supply[f] = 0;
  w.paths.delete(f);
}
/** The land cell of `holder`'s nearest the place, with none of a nation at war with it within `far` cells. */
function cellNear(w: World, lon: number, lat: number, holder: number, far = 6): number {
  const { w: cw, h: ch, controller, terrain } = w.cells;
  const [u, v] = project(lon, lat);
  const [x0, y0] = [Math.floor(u * cw), Math.floor(v * ch)];
  let best = -1;
  let bd = Infinity;
  for (let y = y0 - 12; y <= y0 + 12; y++) {
    for (let x = x0 - 12; x <= x0 + 12; x++) {
      const k = y * cw + x;
      const d = Math.hypot(x - x0, y - y0);
      if (d >= bd || controller[k] !== holder || !isLand(terrain[k]!)) continue;
      let safe = true;
      for (let dy = -far; dy <= far && safe; dy++) for (let dx = -far; dx <= far && safe; dx++) if (w.wars.atWar(holder, controller[k + dy * cw + dx]!)) safe = false;
      if (safe) [best, bd] = [k, d];
    }
  }
  if (best < 0) throw new Error(`no quiet land of ${TAGS_1938H[holder - 1]} near ${lon}, ${lat}`);
  return best;
}
interface Guest {
  name: string;
  f: number;
  cell: number;
}
/** A land formation of `nation` on the ground of `host` at each of `places`, each from another. */
function guests(w: World, nation: string, host: string, places: [number, number][], used: Set<number>): Guest[] {
  return places.map(([lon, lat]) => {
    const f = landOf(w, id(nation)).find((k) => !used.has(k));
    if (f === undefined) throw new Error(`no land formation of ${nation} left`);
    used.add(f);
    const cell = cellNear(w, lon, lat, id(host));
    put(w, f, cell);
    return { name: `${nation} on ${host}'s ground at ${lon}, ${lat}`, f, cell };
  });
}
/**
 * The next `days` midnights: of each guest, 'stays' (idle where it was put, in the end fed), or how it went: 'sent home'
 * (set on its spawn point), 'marches home', or else 'unfed'.
 */
function through(sim: Sim, all: Guest[], days: number): Record<string, string> {
  const out: Record<string, string> = {};
  const w = sim.world;
  const c = w.formations.cols;
  const end = (Math.ceil(sim.tick / 24) + days) * 24 - 1;
  while (sim.tick < end) {
    sim.step(1, (x) => {
      const ev = x.out.events;
      for (let i = 0; i < ev.length; i += 6) if (ev[i + 1] === EventKind.FormationSentHome) for (const g of all) if (g.f === ev[i + 2]) out[g.name] ??= 'sent home';
      quiet(x);
    });
    for (const g of all) if (c.home[g.f] === HOME_MARCH) out[g.name] ??= 'marches home';
  }
  for (const g of all) out[g.name] ??= cellOf(w, g.f) !== g.cell ? 'moved' : c.supply[g.f]! < 0.9 ? `unfed (${c.supply[g.f]!.toFixed(2)})` : 'stays';
  return out;
}
const each = (all: Guest[], as: string): Record<string, string> => Object.fromEntries(all.map((g) => [g.name, as]));
/** All pairs of nations at war. */
function pairsAtWar(w: World): string[] {
  const out: string[] = [];
  for (let a = 1; a <= TAGS_1938H.length; a++) for (let b = a + 1; b <= TAGS_1938H.length; b++) if (w.wars.atWar(a, b)) out.push(`${TAGS_1938H[a - 1]} ${TAGS_1938H[b - 1]}`);
  return out;
}

/** Germany's war with Poland, and Czechoslovakia's and the United States' wars with it: begun by either. */
const RECORDS: [string, (beside: boolean) => TimelineEvent[]][] = [
  ['begun by them', (b) => [war(['GER'], ['POL']), war(['CZS'], ['POL'], b ? ['CZS', 'GER'] : undefined), war(['USA'], ['POL'], b ? ['USA', 'GER'] : undefined)]],
  ['begun by the foe', (b) => [war(['POL'], ['GER']), war(['POL'], ['CZS'], b ? ['CZS', 'GER'] : undefined), war(['POL'], ['USA'], b ? ['USA', 'GER'] : undefined)]],
  ['one begun by it, the others by the foe', (b) => [war(['GER'], ['POL']), war(['POL'], ['CZS'], b ? ['CZS', 'GER'] : undefined), war(['USA', 'BRA'], ['POL'], b ? ['BRA', 'GER'] : undefined)]],
];
/** Guests in the host's land: by land from it, over the sea, and the host's own in the other's; and two that are guests of one another only by the host's war. */
const stand = (w: World): Guest[] => {
  const used = new Set<number>();
  return [
    ...guests(w, 'CZS', 'GER', [[11.6, 48.2], [10.0, 53.5], [6.8, 51.2]], used),
    ...guests(w, 'USA', 'GER', [[9.2, 48.8], [8.7, 50.1], [12.4, 51.3]], used),
    ...guests(w, 'GER', 'CZS', [[14.4, 50.1], [16.6, 49.2]], used),
    ...guests(w, 'USA', 'CZS', [[15.0, 49.4]], used),
    ...guests(w, 'CZS', 'USA', [[-80.0, 40.4]], used),
  ];
};

describe('a war fought beside another makes the two sides partners (ROADMAP R247)', () => {
  // Swept: the records' shape and the seed; in each, guests by land and over the sea, both ways, at eleven places.
  for (const seed of SEEDS) {
    for (const [name, records] of RECORDS) {
      it(`wars ${name}, seed ${seed}: a formation on a partner's ground stays and is fed; in wars apart it is sent home`, () => {
        for (const beside of [false, true]) {
          const sim = still(records(beside), 20, seed);
          const all = stand(sim.world);
          const got = through(sim, all, 2);
          if (beside) expect(got).toEqual(each(all, 'stays'));
          else for (const g of all) expect(['sent home', 'marches home'], `${g.name}, wars apart: ${got[g.name]}`).toContain(got[g.name]);
        }
      }, 300_000);
    }
  }

  it('they are of one side and not in one war, whoever joins either side later; no pair more is at war', () => {
    const joins: TimelineEvent[] = [
      { date: JAN(2), kind: 'join', nation: 'HUN', beside: 'GER', against: 'POL' },
      { date: JAN(3), kind: 'join', nation: 'BRA', beside: 'USA', against: 'POL' },
    ];
    const [apart, joined] = [false, true].map((b) => still([...RECORDS[0]![1](b), ...joins], 60).world);
    expect(pairsAtWar(joined!)).toEqual(pairsAtWar(apart!));
    const side = ['GER', 'CZS', 'USA', 'HUN', 'BRA'];
    for (const a of side) {
      for (const b of side) {
        if (a === b) continue;
        const one = [a, b].sort().join(' ') === 'GER HUN' || [a, b].sort().join(' ') === 'BRA USA';
        expect([joined!.wars.sameSide(id(a), id(b)), joined!.wars.inOneWar(id(a), id(b)), joined!.wars.together(id(a), id(b), id('POL'))], `${a} and ${b}`).toEqual([true, one, true]);
        expect([apart!.wars.sameSide(id(a), id(b)), apart!.wars.inOneWar(id(a), id(b)), apart!.wars.together(id(a), id(b), id('POL'))], `${a} and ${b}, wars apart`).toEqual([one, one, one]);
      }
      expect(joined!.wars.sameSide(id(a), id('POL')) || joined!.wars.sameSide(id(a), id('FRA'))).toBe(false);
    }
    // Saved and loaded: as it was.
    const sim = still(RECORDS[0]![1](true), 20);
    const loaded = new Sim({ scenario: '1938h', seed: 3, assets: assets1938(W) }, { events: RECORDS[0]![1](true) });
    loaded.load(sim.save());
    expect(loaded.world.wars.sameSide(id('USA'), id('GER')) && !loaded.world.wars.inOneWar(id('USA'), id('GER'))).toBe(true);
    for (const s of [sim, loaded]) s.step(30, quiet);
    expect(loaded.hash()).toBe(sim.hash());
  }, 300_000);

  it("a war named beside one its nation is not in is fought alone; a partner's war over, its formations are sent home", () => {
    // France is in no war with Poland: nothing to fight beside.
    const alone = still([war(['GER'], ['POL']), war(['USA'], ['POL'], ['USA', 'FRA'])], 20);
    expect(['GER', 'FRA'].map((t) => alone.world.wars.sameSide(id('USA'), id(t)))).toEqual([false, false]);
    // Germany's war with Poland ends on the third day: the Americans in Germany are sent home the midnight after, those
    // in Czechoslovakia (its war beside Germany's, as theirs) stay.
    const sim = still([...RECORDS[0]![1](true), { date: JAN(3), kind: 'peace', a: 'GER', b: 'POL', terms: 'white' }], 60);
    const w = sim.world;
    expect([w.wars.sameSide(id('USA'), id('GER')), w.wars.sameSide(id('USA'), id('CZS'))]).toEqual([false, true]);
    const used = new Set<number>();
    const gone = guests(w, 'USA', 'GER', [[9.2, 48.8], [12.4, 51.3]], used);
    const left = guests(w, 'USA', 'CZS', [[15.0, 49.4]], used);
    expect(through(sim, [...gone, ...left], 2)).toEqual({ ...each(gone, 'sent home'), ...each(left, 'stays') });
  }, 300_000);
});

// The wars of 1939 to 1943 the replay's Allies fight Germany in, as the timeline has them, a day apart.
const NAMED: [string, Kind, string?][] = [
  ['1939-09-01', 'war'],
  ['1939-09-03', 'join', 'ENG'],
  ['1939-09-03', 'join', 'FRA'],
  ['1940-06-10', 'join', 'ITA'],
  ['1940-06-22', 'leave', 'FRA'],
  ['1941-06-22', 'war'],
  ['1941-12-07', 'war'],
  ['1941-12-08', 'join', 'ENG'],
  ['1941-12-11', 'war'],
  ['1942-11-13', 'join', 'FRA'],
  ['1943-09-08', 'leave', 'ITA'],
  ['1943-10-13', 'war'],
];
/** The timeline's events of those dates, a day apart from 1 January 1938. */
function timelineWars(): TimelineEvent[] {
  return NAMED.flatMap(([date, kind, nation], k) => {
    const found = TIMELINE_1938H.events.filter((e) => e.date === date && e.kind === kind && (!nation || (e.kind === 'join' && e.nation === nation) || (e.kind === 'leave' && e.nations.includes(nation))));
    expect(found.length, `${date} ${kind} ${nation ?? ''}`).toBeGreaterThan(0);
    // Slovakia is not born yet in January 1938.
    return found.map((e, i) => ({ ...e, ...(e.kind === 'war' ? { attackers: e.attackers.filter((t) => t !== 'SLO') } : {}), date: JAN(k + 1), hour: i }));
  });
}

describe("the replay's wars with Germany (ROADMAP R247)", () => {
  it('the United States and the Kingdom of Italy are of one side with the United Kingdom, France and its puppets, and one another; not with the Soviet Union; no pair more at war', () => {
    const events = timelineWars();
    const sim = still(events, NAMED.length * 24 + 2);
    const w = sim.world;
    const bare = still(events.map((e) => {
      if (e.kind !== 'war') return e;
      const { beside: _, ...rest } = e;
      return rest;
    }), NAMED.length * 24 + 2).world;
    expect(pairsAtWar(w)).toEqual(pairsAtWar(bare));
    const sides = (a: string, b: string): string => (w.wars.inOneWar(id(a), id(b)) ? 'one war' : w.wars.sameSide(id(a), id(b)) ? 'one side' : 'strangers');
    expect(Object.fromEntries((['USA', 'ITA', 'ENG', 'FRA', 'FMO', 'CAN', 'SOV', 'SPA'] as const).map((t) => [t, [sides('USA', t), sides('ITA', t)]]).filter(([t]) => t !== 'SPA'))).toEqual({
      USA: ['strangers', 'one side'],
      ITA: ['one side', 'strangers'],
      // Japan's war has the United States and the United Kingdom in it.
      ENG: ['one war', 'one side'],
      FRA: ['one side', 'one side'],
      FMO: ['one side', 'one side'],
      CAN: ['one war', 'one side'],
      SOV: ['strangers', 'strangers'],
    });
    expect((['GER', 'JAP'] as const).map((t) => [t, w.wars.atWar(id('USA'), id(t)), w.wars.atWar(id('FRA'), id(t)), w.wars.atWar(id('ITA'), id(t))])).toEqual([
      ['GER', true, true, true],
      ['JAP', true, false, false],
    ]);
  }, 300_000);

  for (const seed of SEEDS) {
    it(`seed ${seed}: the Americans stay in France, Morocco and Italy, Italians in France, French and British in Italy, all fed; an American at Stockholm is sent home`, () => {
      const sim = still(timelineWars(), NAMED.length * 24 + 2, seed);
      const w = sim.world;
      const used = new Set<number>();
      const stay = [
        ...guests(w, 'USA', 'FRA', [[2.35, 48.86], [-0.4, 49.2], [4.8, 45.8], [-1.7, 48.1], [0.1, 45.6]], used),
        ...guests(w, 'USA', 'FMO', [[-7.6, 33.5], [-5.0, 34.0]], used),
        ...guests(w, 'USA', 'ITA', [[12.5, 41.9], [14.3, 40.9], [15.1, 37.5]], used),
        ...guests(w, 'ITA', 'FRA', [[3.1, 45.8], [1.4, 43.6]], used),
        ...guests(w, 'FRA', 'ITA', [[11.3, 43.8], [16.9, 41.0]], used),
        ...guests(w, 'ENG', 'ITA', [[13.4, 38.0]], used),
      ];
      const gone = guests(w, 'USA', 'SWE', [[18.0, 59.4]], used);
      expect(through(sim, [...stay, ...gone], 3)).toEqual({ ...each(stay, 'stays'), ...each(gone, 'sent home') });
    }, 300_000);
  }
});
