import { describe, expect, it } from 'vitest';
import { project } from '../../src/sim/data/projection';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { FALL_BACK_CELLS, SET_DOWN_PER_CELL } from '../../src/sim/track';
import { applyCommand } from '../../src/sim/tick';
import { Domain, type World } from '../../src/sim/world';
import { isLand } from '../../src/shared/terrain';
import { assets1938 } from '../helpers/earth';

// ROADMAP R260a (ADR-1190; critic run 93's R93-B1). A stage sets the formations it leaves behind its line down on the
// nearest land of their side (R66c, ADR-968), and asked nothing of supply: the stage of 2 January 1942 set 56 German
// formations down in the pocket it cut off, where they starved. Now on land that feeds them, where there is some.

const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const [GER, POL, LIT, EST] = [id('GER'), id('POL'), id('LIT'), id('EST')];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
type Event = TimelineFile['events'][number];
type Ring = [number, number][];
const box = (west: number, east: number, north: number): Ring => [[west, north], [east, north], [east, 47], [west, 47]];
/** The stage's land, its eastern edge the pocket's western one: a part of Poland, or all of it south of Lithuania. */
const EAST = 26.5;
const PART = box(23.5, EAST, 56);
const WHOLE = box(13, EAST, 53.85);
const DAY = 9;

/**
 * Poland's land east of the stage's is Germany's by hand but a pocket of 5 x 5 cells with no city, that no network
 * reaches once the stage has cut it off; Poland's formations stand in two rows of the stage's land beside it. Returns the world in the hour before the
 * stage.
 */
function set(kind: 'occupy' | 'withdraw', ring: Ring, hour: number, seed: number, ally: '' | 'LIT' | 'EST'): { sim: Sim; pocket: Set<number>; inRing: (cell: number) => boolean; left: number[] } {
  const events: Event[] = [
    { date: '1938-01-01', kind: 'war', attackers: ['GER'], defenders: ally ? ['POL', ally] : ['POL'] },
    { date: '1938-01-01', hour: 1, kind: 'hold', sides: [['GER'], ally ? ['POL', ally] : ['POL']], until: '1939-01-01' },
    kind === 'occupy' ? { date: '1938-01-10', hour, kind, by: 'GER', of: ['POL'], ring, fightDays: 0 } : { date: '1938-01-10', hour, kind, nation: 'POL', ring },
  ];
  const sim = new Sim({ scenario: '1938h', seed, assets: assets1938(SIZE_1938.w) }, { events });
  sim.step(3, quiet);
  const w = sim.world;
  w.settings.aiEnabled = false;
  const { w: W, h: H } = w.cells;
  const at = (lon: number, lat: number): [number, number] => {
    const [u, v] = project(lon, lat);
    return [u * W, v * H];
  };
  const [ex] = at(EAST, 52);
  const [, py] = at(27, 52.3);
  const x0 = Math.ceil(ex - 0.5);
  const y0 = Math.floor(py);
  const pocket = new Set<number>();
  for (let y = y0; y < y0 + 5; y++) for (let x = x0; x < x0 + 5; x++) pocket.add(y * W + x);
  for (const c of pocket) expect([w.cells.controller[c], isLand(w.cells.terrain[c]!)], 'the pocket is Polish land').toEqual([POL, true]);
  w.cities.forEach((ci) => expect(pocket.has(w.cities.cols.cell[ci]!), 'a city in the pocket').toBe(false));
  const inRing = (cell: number): boolean => {
    const x = (cell % W) + 0.5;
    const y = Math.floor(cell / W) + 0.5;
    const [l, t] = at(ring[0]![0], ring[0]![1]);
    const [r, b] = at(ring[2]![0], ring[2]![1]);
    return x >= l && x <= r && y >= t && y <= b;
  };
  // Germany's by hand: east of the stage's land all but the pocket; where the stage takes the whole, all else. Arabia is
  // then Poland's, far out of reach: its capital with it: it lives on through the stage.
  const SAU = id('SAU');
  for (let c = 0; c < W * H; c++) {
    if (w.cells.controller[c] === POL && !pocket.has(c) && !inRing(c) && (ring === WHOLE || (c % W) + 0.5 > ex)) w.setController(c, GER);
    if (w.cells.owner[c] === SAU) {
      w.setOwner(c, POL);
      w.setController(c, POL);
    }
  }
  const cc = w.cities.cols;
  w.cities.forEach((ci) => {
    if (cc.capitalOf[ci] === POL) cc.capitalOf[ci] = 0;
  });
  w.cities.forEach((ci) => {
    if (cc.capitalOf[ci] === SAU) cc.capitalOf[ci] = POL;
  });
  // Twelve of Poland's in the stage's land, two columns west of the pocket; the rest of its army out of the world.
  const f = w.formations.cols;
  const mine: number[] = [];
  w.formations.forEach((i) => {
    if (f.nation[i] === POL && w.rules?.templates[f.template[i]!]?.domain === Domain.land) mine.push(i);
  });
  expect(mine.length).toBeGreaterThanOrEqual(12);
  const left = mine.slice(0, 12);
  for (const i of mine.slice(12)) applyCommand(w, { kind: 'removeFormation', id: i });
  left.forEach((i, k) => {
    f.x[i] = x0 - 2 + (k % 2) + 0.5;
    f.y[i] = y0 + (Math.floor(k / 2) % 5) + 0.5;
    f.moving[i] = 0;
    f.home[i] = 0;
    w.paths.delete(i);
  });
  sim.step(DAY * 24 + hour - sim.tick, quiet);
  // On Poland's network still, by the stage's land: it is the stage that cuts it off, and the layer is refreshed twice a day.
  for (const c of pocket) expect(w.cells.controller[c], 'the pocket').toBe(POL);
  for (const i of left) expect(inRing(cellOf(w, i)), 'on the land of the stage').toBe(true);
  return { sim, pocket, inRing, left };
}

const cellOf = (w: World, i: number): number => Math.floor(w.formations.cols.y[i]!) * w.cells.w + Math.floor(w.formations.cols.x[i]!);
/** Their cells in the hour after the stage: every one of them there, two to a cell at the most. */
function setDown(sim: Sim, left: number[]): number[] {
  sim.step(1, quiet);
  const w = sim.world;
  const cells = left.map((i) => {
    expect(w.formations.has(i), `formation ${i}`).toBe(true);
    return cellOf(w, i);
  });
  for (const c of cells) expect(cells.filter((k) => k === c).length).toBeLessThanOrEqual(SET_DOWN_PER_CELL);
  return cells;
}

describe("a stage sets the formations it leaves behind down on land that feeds them (ROADMAP R260a)", () => {
  for (const kind of ['occupy', 'withdraw'] as const)
    for (const hour of [0, 13])
      for (const seed of [SEED_1938H, 5]) {
        const name = `${kind}, hour ${hour}, seed ${seed}`;
        it(`${name}: on its own side's, past a nearer pocket no network reaches`, () => {
          const { sim, pocket, inRing, left } = set(kind, PART, hour, seed, '');
          const w = sim.world;
          for (const c of setDown(sim, left)) {
            expect([w.cells.controller[c], pocket.has(c), inRing(c)]).toEqual([POL, false, false]);
          }
          // Two days on, the layer refreshed over the stage's line: fed.
          sim.step(48, quiet);
          for (const i of left) expect(w.formations.cols.supply[i], `formation ${i}`).toBeGreaterThan(0);
          if (kind === 'occupy') for (const c of pocket) expect(w.cells.supply[c], 'the pocket, cut off').toBe(0);
        }, 300_000);

        it(`${name}: on an ally's where its own side's is none fed in reach`, () => {
          const { sim, pocket, left } = set(kind, WHOLE, hour, seed, 'LIT');
          const w = sim.world;
          for (const c of setDown(sim, left)) expect([w.cells.controller[c], pocket.has(c), w.cells.supply[c] !== 0]).toEqual([LIT, false, true]);
        }, 300_000);

        // R270: the 39 Italian divisions of January 1942 stood 41 steps and more from the Germans' land.
        it(`${name}: on an ally's past ${FALL_BACK_CELLS} steps too`, () => {
          const { sim, pocket, left } = set(kind, WHOLE, hour, seed, 'EST');
          const w = sim.world;
          const from = left.map((i) => Math.floor(w.formations.cols.y[i]!));
          setDown(sim, left).forEach((c, k) => {
            expect([w.cells.controller[c], pocket.has(c), w.cells.supply[c] !== 0]).toEqual([EST, false, true]);
            expect(from[k]! - Math.floor(c / w.cells.w), 'rows off').toBeGreaterThan(FALL_BACK_CELLS);
          });
        }, 300_000);

        it(`${name}: on the nearest as before where none is fed`, () => {
          const { sim, pocket, left } = set(kind, WHOLE, hour, seed, '');
          for (const c of setDown(sim, left)) expect(pocket.has(c)).toBe(true);
        }, 300_000);
      }
});
