import { describe, expect, it } from 'vitest';
import type { Admin1Meta } from '../../src/shared/admin1';
import { Terrain } from '../../src/shared/terrain';
import type { TimelineEvent } from '../../src/sim/data/schemas';
import { forEachCellInRing } from '../../src/sim/data/ownership';
import { project, unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { applyCommand } from '../../src/sim/tick';
import { Sim } from '../../src/sim/sim';
import { orderLanding, transportRoom } from '../../src/sim/systems/amphibious';
import { destroyFormation } from '../../src/sim/systems/elements';
import { Domain, portSeaOf, type World } from '../../src/sim/world';
import { referenceHolders, referenceOwners } from '../../tools/diag/historyMatch';
import { assets1938 } from '../helpers/earth';

// ROADMAP R248a (ADR-1182; found by R246a's read). Japan's stages of 1942 took the army of the nation whose land they take
// (the Indies' on 9 March; the Philippines', and the Americans' there, on 6 May) and of no other. The British in Borneo
// stayed and took back what the stages gave; Sarawak, Japan's own by then, no stage named. Boats under way came ashore at
// Hong Kong and at Rangoon after their fall. The hold of 22 July 1942 froze all of it to 1945, and the American and the
// British army massed at it. Now Hong Kong's, the Indies' and Burma's events take the allies there too (Hong Kong's
// garrison captured, the others home), the Indies' stage takes all of Borneo, and the hold stands from 20 May 1942, the
// last of Japan's conquests; New Guinea's from 9 March (with nothing to fight in Borneo, Japan's army there walked into
// Papua on two seeds of six). Told by the events run on a world, in their order.

type Ring = readonly (readonly [number, number])[];
type LonLat = readonly [number, number];
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
const [JAP, ENG, USA, AST, RAJ, CAN, SAR] = [id('JAP'), id('ENG'), id('USA'), id('AST'), id('RAJ'), id('CAN'), id('SAR')];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};

const events = TIMELINE_1938H.events;
/** The wars, as the timeline makes them (Pearl Harbor, the Empire, the Indies). */
const WARS = events.filter((e) => (e.kind === 'war' || e.kind === 'join') && ((e.kind === 'war' && e.attackers[0] === 'JAP') || (e.kind === 'join' && e.against === 'JAP')) && e.date >= '1941-12-07' && e.date <= '1941-12-08');
/** The days of Japan's conquests, and the day of January 1938 each is told on here; the hold's old day among them. */
const DAYS: Readonly<Record<string, number>> = { '1941-12-25': 3, '1942-02-01': 5, '1942-02-15': 7, '1942-03-09': 9, '1942-05-06': 11, '1942-05-20': 13, '1942-07-22': 23 };
/** A point of East Asia, from India's border to the Pacific's middle. */
const inAsia = ([lon, lat]: LonLat): boolean => lon > 91 && lon < 156 && lat > -12 && lat < 29;
const middle = (ring: Ring): LonLat => [ring.reduce((m, p) => m + p[0], 0) / ring.length, ring.reduce((m, p) => m + p[1], 0) / ring.length];
/** Japan's conquests' events: the withdraws from their rings, the stages, the holds of Japan's fronts in the south. */
const CONQUESTS = events.filter(
  (e) =>
    e.date in DAYS &&
    (((e.kind === 'withdraw' || e.kind === 'occupy') && inAsia(middle(e.ring))) || (e.kind === 'hold' && e.sides.some((s) => s.includes('JAP')) && e.sides.some((s) => s.some((n) => n === 'USA' || n === 'RAJ' || n === 'AST')))),
);
const onDay = (e: TimelineEvent, day: number): TimelineEvent => ({ ...e, date: `1938-01-${String(day).padStart(2, '0')}` });
const stageOf = (date: string): Extract<TimelineEvent, { kind: 'occupy' }> => {
  const hits = CONQUESTS.filter((e): e is Extract<TimelineEvent, { kind: 'occupy' }> => e.kind === 'occupy' && e.by === 'JAP' && e.date === date);
  expect(hits.length, `${date}'s stage`).toBe(1);
  return hits[0]!;
};

const assets = assets1938(SIZE_1938.w);
const cellAt = (w: World, [lon, lat]: LonLat): number => {
  const [u, v] = project(lon, lat);
  return Math.floor(v * w.cells.h) * w.cells.w + Math.floor(u * w.cells.w);
};
const cellOf = (w: World, f: number): number => Math.floor(w.formations.cols.y[f]!) * w.cells.w + Math.floor(w.formations.cols.x[f]!);
const placeOf = (w: World, c: number): LonLat => unproject(((c % w.cells.w) + 0.5) / w.cells.w, (Math.floor(c / w.cells.w) + 0.5) / w.cells.h) as [number, number];
/** The land cells of a ring. */
function landIn(w: World, ring: Ring): number[] {
  const out: number[] = [];
  forEachCellInRing(ring, w.cells.w, w.cells.h, (c) => {
    if (w.cells.terrain[c]! >= Terrain.Plains) out.push(c);
  });
  return out;
}
/** The nearest land cell to a place. */
function landNear(w: World, at: LonLat): number {
  const c = cellAt(w, at);
  const [x, y] = [c % w.cells.w, Math.floor(c / w.cells.w)];
  let best = -1;
  let d2 = Infinity;
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const k = (y + dy) * w.cells.w + x + dx;
      if (w.cells.terrain[k]! >= Terrain.Plains && dx * dx + dy * dy < d2) [best, d2] = [k, dx * dx + dy * dy];
    }
  }
  expect(best).toBeGreaterThanOrEqual(0);
  return best;
}

/** The world of the wars and the conquests' events (each on its day of DAYS), three hours in, its AI off, no fleet of Japan's at sea. */
function world(): Sim {
  const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets }, { events: [...WARS.map((e) => ({ ...onDay(e, 1), hour: 0 }) as TimelineEvent), ...CONQUESTS.map((e) => onDay(e, DAYS[e.date]!))] });
  sim.step(3, quiet);
  const w = sim.world;
  w.settings.aiEnabled = false;
  const gone: number[] = [];
  w.formations.forEach((f) => {
    if (w.formations.cols.nation[f] === JAP && w.isFleet(f)) gone.push(f);
  });
  for (const f of gone) destroyFormation(w, f);
  for (const n of [ENG, USA, AST, RAJ, CAN, SAR, id('DEI')]) expect(w.wars.atWar(JAP, n), TAGS_1938H[n - 1]).toBe(true);
  return sim;
}
/** Steps to the hour before the events of a date. */
function toEve(sim: Sim, date: string): void {
  sim.step((DAYS[date]! - 1) * 24 - sim.tick, quiet);
}
/** Steps over a date's events (its hours 0 to 2). */
function over(sim: Sim): void {
  sim.step(4, quiet);
}

/** `n` land formations of a nation, put at the places given, off any march (its first that stand on land). */
function put(w: World, nation: number, places: readonly LonLat[]): number[] {
  const c = w.formations.cols;
  const out: number[] = [];
  w.formations.forEach((f) => {
    if (out.length < places.length && c.nation[f] === nation && w.rules?.templates[c.template[f]!]?.domain === Domain.land && !w.offLand(f) && !w.heroes.has(f) && c.strength[f]! > 0) out.push(f);
  });
  expect(out.length, `formations of ${TAGS_1938H[nation - 1]}`).toBe(places.length);
  out.forEach((f, k) => {
    [c.x[f], c.y[f]] = w.cellPoint(landNear(w, places[k]!));
    c.moving[f] = 0;
    c.home[f] = 0;
    w.paths.delete(f);
  });
  return out;
}

/** How many of `cells` each nation holds, named. */
function tally(w: World, cells: readonly number[]): Record<string, number> {
  const m: Record<string, number> = {};
  for (const c of cells) {
    const t = TAGS_1938H[w.cells.controller[c]! - 1] ?? '-';
    m[t] = (m[t] ?? 0) + 1;
  }
  return m;
}

const maps = TIMELINE_1938H.maps!;
const meta = JSON.parse(new TextDecoder().decode(assets.admin1Meta)) as Admin1Meta[];
/** Who holds each cell by the map of a date, drawn apart from the events. */
function heldOn(w: World, date: string): ArrayLike<number> {
  const k = maps.findIndex((m) => m.date === date);
  const { province, terrain, w: W, h: H } = w.cells;
  const owners = referenceOwners(new Sim({ scenario: '1938h', seed: SEED_1938H, assets }, { events: [] }).world.cells.owner, province, terrain, meta, maps, k, TAGS_1938H, W, H);
  return referenceHolders(owners, province, terrain, meta, maps[k]!, TAGS_1938H, W, H);
}

/** Places in the Indies and all of Borneo. */
const INDIES: readonly LonLat[] = [
  [110.34, 1.55], // Kuching
  [114.9, 4.9], // Brunei
  [116.07, 5.98], // Jesselton
  [117.9, 5.84], // Sandakan
  [117.6, 3.3], // Tarakan
  [116.83, -1.27], // Balikpapan
  [109.33, -0.02], // Pontianak
  [106.8, -6.3], // Batavia
  [112.7, -7.4], // Surabaya
  [104.75, -2.98], // Palembang
  [98.67, 3.58], // Medan
  [119.5, -5.1], // Makassar
  [128.2, -3.6], // Ambon
  [140.6, -2.6], // Hollandia
];
/** Places beside them that the Indies' stage does not touch: Mindanao, Jolo, Papua, Australia. */
const BESIDE: readonly LonLat[] = [
  [125.5, 7.1],
  [121.0, 6.0],
  [147.2, -9.4],
  [130.9, -12.5],
];
const HONG_KONG: LonLat = [114.16, 22.35];
const RANGOON: LonLat = [96.2, 16.9];

describe("Japan's conquests of 1941–42 (ROADMAP R248a)", () => {
  it('the land: every cell the map of 1 November 1942 gives Japan is Japan’s, whoever held it and where Japan owned it', () => {
    const start = new Sim({ scenario: '1938h', seed: SEED_1938H, assets }, { events: [] }).world;
    const map = heldOn(start, '1942-11-01');
    const sarawak: number[] = [];
    for (let c = 0; c < start.cells.owner.length; c++) if (start.cells.owner[c] === SAR && start.cells.terrain[c]! >= Terrain.Plains) sarawak.push(c);
    expect(sarawak.length).toBeGreaterThan(300);
    const left: string[] = [];
    // Portugal's Timor (38 cells), a neutral's, is the map's and no stage's; Hong Kong's three cells are Britain's of the start.
    const ours = (c: number, date: string): boolean => (date === '1941-12-25' ? start.cells.owner[c] === ENG : map[c] === JAP && start.cells.owner[c] !== id('POR'));
    // Held by each of the allies in turn in the hour before each stage, with Sarawak as it is and Japan's own (annexed).
    for (const holder of [ENG, USA, AST, RAJ]) {
      for (const annexed of [false, true]) {
        const sim = world();
        const w = sim.world;
        for (const date of ['1941-12-25', '1942-02-01', '1942-02-15', '1942-03-09', '1942-05-06', '1942-05-20'] as const) {
          toEve(sim, date);
          if (annexed && date === '1942-02-15') for (const c of sarawak) w.setOwner(c, JAP);
          const ring = date === '1942-03-09' ? [...landIn(w, stageOf(date).ring), ...landIn(w, stageOf('1942-02-01').ring)] : landIn(w, stageOf(date).ring);
          const all = [...new Set(ring)].filter((c) => ours(c, date));
          expect(all.length, date).toBeGreaterThanOrEqual(date === '1941-12-25' ? 3 : 100);
          for (const c of all) w.setController(c, holder);
          over(sim);
          const not = all.filter((c) => w.cells.controller[c] !== JAP);
          // On 1 February the island's south is the Indies' still, and on the other days a stage's ring has others' land in it.
          const named = date === '1942-02-01' ? not.filter((c) => [SAR, ENG].includes(w.cells.owner[c]!)) : date === '1942-03-09' ? not : not.filter((c) => stageOf(date).of.includes(TAGS_1938H[w.cells.owner[c]! - 1]!));
          if (named.length > 0) left.push(`${date}, held by ${TAGS_1938H[holder - 1]}${annexed ? ', Sarawak Japan’s' : ''}: ${named.length} of ${all.length} cells not Japan’s (${JSON.stringify(tally(w, named))})`);
        }
      }
    }
    expect(left).toEqual([]);
  });

  it('the armies: the allies in the Indies and Borneo go home on 9 March 1942, their men in the pool; those beside it stay', () => {
    const told: string[] = [];
    for (const nation of [ENG, USA, AST, RAJ]) {
      const sim = world();
      const w = sim.world;
      toEve(sim, '1942-03-09');
      // As many of the places as the nation has divisions (Australia and the Raj have few in 1938).
      let have = 0;
      w.formations.forEach((f) => {
        if (w.formations.cols.nation[f] === nation && w.rules?.templates[w.formations.cols.template[f]!]?.domain === Domain.land && !w.offLand(f) && !w.heroes.has(f) && w.formations.cols.strength[f]! > 0) have++;
      });
      const places = INDIES.slice(0, Math.min(INDIES.length, have - 1));
      expect(places.length, TAGS_1938H[nation - 1]).toBeGreaterThanOrEqual(2);
      const beside = BESIDE.slice(0, Math.min(BESIDE.length, have - places.length));
      const all = put(w, nation, [...places, ...beside]);
      const [there, near] = [all.slice(0, places.length), all.slice(places.length)];
      const c = w.formations.cols;
      const men = there.reduce((m, f) => m + c.strength[f]!, 0);
      const pool = w.nations.cols.manpower[nation]!;
      over(sim);
      const stay = there.filter((f) => w.formations.has(f));
      if (stay.length > 0) told.push(`${TAGS_1938H[nation - 1]}: ${stay.length} of ${there.length} stay`);
      else expect(w.nations.cols.manpower[nation]! - pool, `${TAGS_1938H[nation - 1]}'s pool`).toBeGreaterThanOrEqual(men);
      for (const f of near) expect(w.formations.has(f), `${TAGS_1938H[nation - 1]} beside`).toBe(true);
    }
    expect(told).toEqual([]);
  });

  it('Hong Kong on 25 December 1941: its garrison taken, the British, the Indian and the Canadian men lost; Americans there go home', () => {
    const told: string[] = [];
    for (const nation of [ENG, RAJ, CAN, USA]) {
      const sim = world();
      const w = sim.world;
      toEve(sim, '1941-12-25');
      // Those standing there first (the British garrison of 1938) are no part of the count: one put there.
      const [f] = put(w, nation, [HONG_KONG]) as [number];
      const men = w.formations.cols.strength[f]!;
      const pool = w.nations.cols.manpower[nation]!;
      over(sim);
      if (w.formations.has(f)) {
        told.push(`${TAGS_1938H[nation - 1]} stays`);
        continue;
      }
      const back = w.nations.cols.manpower[nation]! - pool;
      if (nation === USA) expect(back).toBeGreaterThanOrEqual(men);
      else expect(back, TAGS_1938H[nation - 1]).toBeLessThan(men);
    }
    expect(told).toEqual([]);
  });

  it('Burma on 20 May 1942: the Americans there go home with the British and the Indians', () => {
    const told: string[] = [];
    for (const nation of [ENG, RAJ, USA]) {
      const sim = world();
      const w = sim.world;
      toEve(sim, '1942-05-20');
      const [f] = put(w, nation, [RANGOON]) as [number];
      const men = w.formations.cols.strength[f]!;
      const pool = w.nations.cols.manpower[nation]!;
      over(sim);
      if (w.formations.has(f)) told.push(`${TAGS_1938H[nation - 1]} stays`);
      else expect(w.nations.cols.manpower[nation]! - pool).toBeGreaterThanOrEqual(men);
    }
    expect(told).toEqual([]);
  });

  it('boats under way for Hong Kong on 25 December 1941, for Borneo on 9 March and for Rangoon on 20 May 1942 turn back', () => {
    const told: string[] = [];
    for (const [nation, date, at, port] of [
      [ENG, '1941-12-25', HONG_KONG, 'Singapore'],
      [USA, '1941-12-25', HONG_KONG, 'Manila'],
      [ENG, '1942-03-09', [110.34, 1.55], 'Singapore'],
      [USA, '1942-03-09', [117.9, 5.84], 'Manila'],
      [USA, '1942-05-20', RANGOON, 'Calcutta'],
    ] as const) {
      const sim = world();
      const w = sim.world;
      const c = w.formations.cols;
      toEve(sim, date);
      const i = w.ports.findIndex((p) => p.name === port);
      expect(i, port).toBeGreaterThanOrEqual(0);
      w.setController(w.ports[i]!.cell, nation);
      let fleet = 0;
      w.formations.forEach((f) => {
        if (fleet === 0 && c.nation[f] === nation && w.isFleet(f) && transportRoom(w, f) > 0 && ![...w.embarked.values()].some((e) => e.fleet === f)) fleet = f;
      });
      expect(fleet, `${TAGS_1938H[nation - 1]}'s transports`).toBeGreaterThan(0);
      [c.x[fleet], c.y[fleet]] = w.cellPoint(portSeaOf(w)[i]!);
      c.moving[fleet] = 0;
      const [f] = put(w, nation, [placeOf(w, w.ports[i]!.cell)]) as [number];
      // The land there Japan's by then, as the stage finds it: a landing on a foe's land.
      const ring = landIn(w, stageOf(date).ring);
      const target = landNear(w, at);
      w.setController(target, JAP);
      const [tx, ty] = w.cellPoint(target);
      expect(orderLanding(w, f, tx, ty, fleet), `${TAGS_1938H[nation - 1]} aboard for ${date}`).toBe(true);
      const land = new Set(ring);
      expect(land.has(w.embarked.get(f)!.land)).toBe(true);
      over(sim);
      const to = w.embarked.get(f)?.land ?? cellOf(w, f);
      if (w.formations.has(f) && land.has(to)) told.push(`${TAGS_1938H[nation - 1]}, ${date}: still bound for it`);
    }
    expect(told).toEqual([]);
  });

  it('the Pacific’s hold stands from 20 May 1942, the last of the conquests: an American division ashore at Rangoon takes nothing more', () => {
    const sim = world();
    const w = sim.world;
    toEve(sim, '1942-05-20');
    over(sim);
    const held = [USA, ENG, AST, RAJ, id('BUR')].filter((n) => !w.holds(n, JAP)).map((n) => TAGS_1938H[n - 1]);
    const hold = CONQUESTS.filter((e): e is Extract<TimelineEvent, { kind: 'hold' }> => e.kind === 'hold' && e.sides.some((s) => s.includes('USA')));
    expect(hold.map((e) => e.until)).toEqual(['1945-09-02']);
    // An American division ashore at Rangoon the hour after (the boats of June 1942), its beachhead taken, sent inland.
    const burma = landIn(w, stageOf('1942-05-20').ring).filter((c) => w.cells.controller[c] === JAP);
    expect(burma.length).toBeGreaterThan(1500);
    const [f] = put(w, USA, [RANGOON]) as [number];
    expect(burma).toContain(cellOf(w, f));
    w.setController(cellOf(w, f), USA);
    const [x, y] = w.cellPoint(landNear(w, [95.2, 18.8]));
    applyCommand(w, { kind: 'moveFormation', id: f, x, y, nation: USA });
    sim.step(8 * 24, quiet);
    expect(w.track!.ended).toBe(false);
    expect({ notHeld: held, taken: burma.filter((c) => w.cells.controller[c] === USA).length - 1 }).toEqual({ notHeld: [], taken: 0 });
  });

  it('New Guinea’s front is held from 9 March 1942: a Japanese march from the Indies’ half takes nothing of Papua', () => {
    const sim = world();
    const w = sim.world;
    toEve(sim, '1942-03-09');
    over(sim);
    const papua: number[] = [];
    for (let c = 0; c < w.cells.owner.length; c++) {
      const [lon, lat] = placeOf(w, c);
      if (w.cells.owner[c] === AST && w.cells.terrain[c]! >= Terrain.Plains && lon > 140.9 && lon < 148 && lat > -10 && lat < -2) papua.push(c);
    }
    expect(papua.length).toBeGreaterThan(400);
    const [f] = put(w, JAP, [[140.3, -4.6]]) as [number];
    expect(w.cells.controller[cellOf(w, f)]).toBe(JAP);
    const [x, y] = w.cellPoint(landNear(w, [143.5, -5.6]));
    applyCommand(w, { kind: 'moveFormation', id: f, x, y, nation: JAP });
    sim.step(8 * 24, quiet);
    expect(w.track!.ended).toBe(false);
    expect({ held: w.holds(JAP, AST), taken: papua.filter((c) => w.cells.controller[c] === JAP).length }).toEqual({ held: true, taken: 0 });
  });

  it('the maps of 1942, 1944 and June 1945: Hong Kong is Japan’s, as the land round it', () => {
    const start = new Sim({ scenario: '1938h', seed: SEED_1938H, assets }, { events: [] }).world;
    const land = landIn(start, stageOf('1941-12-25').ring).filter((c) => start.cells.owner[c] === ENG);
    expect(land.length).toBe(3);
    for (const [date, by] of [
      ['1941-12-01', ENG],
      ['1942-11-01', JAP],
      ['1944-06-05', JAP],
      ['1945-06-01', JAP],
      ['1945-10-26', ENG],
    ] as const) {
      const map = heldOn(start, date);
      expect(
        land.map((c) => map[c]),
        date,
      ).toEqual([by, by, by]);
    }
  });
});
