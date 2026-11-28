import { describe, expect, it } from 'vitest';
import { Terrain } from '../../src/shared/terrain';
import type { TimelineEvent, TimelineFile } from '../../src/sim/data/schemas';
import { forEachCellInRing } from '../../src/sim/data/ownership';
import { project, unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import type { World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R246a: the Allies' Svalbard and Jan Mayen, from Norway's capitulation to its freeing, is those islands alone.
// Their ring once took 116 cells of Finnmark's coast with them, the North Cape too: a land border of the United Kingdom's
// with Germany, and the British, the American and much of the German army stood at it from 1941 to 1945. Told by the
// timeline's own maps (drawn apart from the events: 1 July 1940 and 1 June 1945), then by the events run on a world.

type Transfer = Extract<TimelineEvent, { kind: 'transfer' }>;
type LonLat = readonly [number, number];

const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
const [GER, ENG, NOR] = [id('GER'), id('ENG'), id('NOR')];

/** The timeline's one event of `kind` the test asks for. */
function one<K extends TimelineEvent['kind']>(kind: K, is: (e: Extract<TimelineEvent, { kind: K }>) => boolean): Extract<TimelineEvent, { kind: K }> {
  const all = TIMELINE_1938H.events.filter((e): e is Extract<TimelineEvent, { kind: K }> => e.kind === kind && is(e as Extract<TimelineEvent, { kind: K }>));
  expect(all.length).toBe(1);
  return all[0]!;
}
const given: Transfer = one('transfer', (e) => e.to === 'ENG' && e.from.includes('NOR'));
const back: Transfer = one('transfer', (e) => e.to === 'NOR' && e.from.includes('ENG'));
const annexed = one('annex', (e) => e.annexer === 'GER' && e.target === 'NOR');
const freed = one('born', (e) => e.nation === 'NOR');

const worldOf = (tl?: TimelineFile): Sim => new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(SIZE_1938.w) }, tl);

/** Norway's land cells (at the start) in a ring, in order. */
function norwayIn(w: World, ring: readonly LonLat[]): number[] {
  const out: number[] = [];
  forEachCellInRing(ring as [number, number][], w.cells.w, w.cells.h, (c) => {
    if (w.cells.terrain[c]! >= Terrain.Plains && w.cells.owner[c] === NOR) out.push(c);
  });
  return out.sort((a, b) => a - b);
}

/** The islands by the map of `date`: Norway's land in its regions of `owner` that name no ground but Norway's. */
function islandsByMap(w: World, date: string, owner: string): number[] {
  const map = TIMELINE_1938H.maps!.find((m) => m.date === date)!;
  const cells = (map.regions ?? []).filter((r) => r.owner === owner).flatMap((r) => norwayIn(w, r.ring));
  return [...new Set(cells)].sort((a, b) => a - b);
}

/** The land cell at a place. */
function cellAt(w: World, lon: number, lat: number): number {
  const [u, v] = project(lon, lat);
  const c = Math.floor(v * w.cells.h) * w.cells.w + Math.floor(u * w.cells.w);
  expect(w.cells.terrain[c]!).toBeGreaterThanOrEqual(Terrain.Plains);
  return c;
}

const latOf = (w: World, c: number): number => unproject(((c % w.cells.w) + 0.5) / w.cells.w, (Math.floor(c / w.cells.w) + 0.5) / w.cells.h)[1];

/** The cells `a` holds with a cell `b` holds beside them (corners too). */
function border(w: World, a: number, b: number): number {
  const { controller, w: W, h: H } = w.cells;
  let n = 0;
  for (let c = 0; c < controller.length; c++) {
    if (controller[c] !== a) continue;
    const x = c % W;
    const y = Math.floor(c / W);
    let beside = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (y + dy < 0 || y + dy >= H) continue;
        if (controller[(y + dy) * W + ((x + dx + W) % W)] === b) beside = true;
      }
    }
    if (beside) n++;
  }
  return n;
}

describe('Svalbard and Jan Mayen in the Allies’ hands (ROADMAP R246a)', () => {
  it('both rings take the islands, as the maps draw them, and none of the mainland', () => {
    const w = worldOf().world;
    const islands = islandsByMap(w, '1940-07-01', 'ENG');
    expect(islandsByMap(w, '1945-06-01', 'NOR')).toEqual(islands);
    // Svalbard (Bear Island with it) and Jan Mayen.
    expect(islands.filter((c) => latOf(w, c) > 73).length).toBe(1653);
    expect(islands.filter((c) => latOf(w, c) < 73).length).toBe(6);
    for (const [name, e] of [
      ['given', given],
      ['back', back],
    ] as const) {
      const cells = norwayIn(w, e.ring!);
      const islandSet = new Set(islands);
      expect({ ring: name, mainland: cells.filter((c) => !islandSet.has(c)).length }).toEqual({ ring: name, mainland: 0 });
      expect(cells).toEqual(islands);
    }
  });

  it("run on a world: the islands the United Kingdom's and the mainland Germany's, with no land border between the two; then all Norway's", () => {
    // The four events as the timeline has them, on two days of January 1938, Norway and Germany at peace until then.
    const tl: TimelineFile = {
      events: [
        { ...given, date: '1938-01-02' },
        { ...annexed, date: '1938-01-02' },
        { ...freed, date: '1938-01-03' },
        { ...back, date: '1938-01-03' },
      ],
    };
    const sim = worldOf(tl);
    const w = sim.world;
    const { owner, controller } = w.cells;
    const norway: number[] = [];
    for (let c = 0; c < owner.length; c++) if (owner[c] === NOR) norway.push(c);
    const islands = new Set(islandsByMap(w, '1940-07-01', 'ENG'));
    const cape = cellAt(w, 25.8, 71.0);
    const longyear = cellAt(w, 15.6, 78.1);
    expect(border(w, ENG, GER)).toBe(0);
    sim.step(24 + annexed.hour! + 1, (x) => {
      x.out.events.length = 0;
      x.out.fires.length = 0;
    });
    expect(w.track!.next).toBe(2);
    expect(w.nations.cols.living[NOR]).toBe(0);
    expect([owner[cape], controller[cape]]).toEqual([GER, GER]);
    expect([owner[longyear], controller[longyear]]).toEqual([ENG, ENG]);
    const wrong = norway.filter((c) => owner[c] !== (islands.has(c) ? ENG : GER) || controller[c] !== owner[c]);
    expect(wrong.length).toBe(0);
    expect(border(w, ENG, GER)).toBe(0);
    sim.step(24, (x) => {
      x.out.events.length = 0;
      x.out.fires.length = 0;
    });
    expect(w.track!.next).toBe(4);
    expect(w.nations.cols.living[NOR]).toBe(1);
    expect(norway.filter((c) => owner[c] !== NOR || controller[c] !== NOR).length).toBe(0);
  });
});
