import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { project, unproject } from '../../src/sim/data/projection';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { orderLanding, transportRoom } from '../../src/sim/systems/amphibious';
import { destroyFormation } from '../../src/sim/systems/elements';
import { Domain, portSeaOf, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R246c (ADR-1178; found by R246b). A `withdraw` takes a nation's army out of a land: its formations there are
// taken, set down behind the line or sent home. Those at sea for that land sailed on, landed days after the surrender and
// took the cell they landed on, the beachhead of a front history had not (the Philippines after Corregidor, 6 May 1942,
// on five seeds of eight; Assab and Berbera after Amba Alagi). Now they turn back in the withdraw's hour: their transports
// sail for the nearest port of their nation's off that land, and they go ashore there.
// R253a (found by R253's checker): those that go aboard in the withdraw's own hour, after it (the AI's orders, at
// a day's first hour), turn back in the next. Before, two American divisions went aboard at Samoa for Java in the hour the
// Indies were left, 9 March 1942, landed on it on 1 April and held 220 cells of Japan's stage to 1945 (seed 1).

const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const [ITA, ENG, GER] = [id('ITA'), id('ENG'), id('GER')];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
type Event = TimelineFile['events'][number];
type LonLat = [number, number];
const EAST_AFRICA: LonLat[] = [[32, 18.5], [52.5, 18.5], [52.5, -3], [32, -3]];
/** East Africa without Eritrea's south: Massawa in it, Assab not. */
const NORTH: LonLat[] = [[32, 18.5], [52.5, 18.5], [52.5, 14.5], [32, 14.5]];
const MASSAWA: LonLat = [39.5, 15.5];
const ASSAB: LonLat = [42.6, 13.1];
const WAR: Event = { date: '1938-01-01', kind: 'war', attackers: ['ITA', 'GER'], defenders: ['ENG'], without: ['EGY', 'IRE'] };
/** The seeds swept (ADR-829): the scenario's own and another. */
const SEEDS = [SEED_1938H, 7] as const;
const DAY = 20;
const DATE = '1938-01-21';

/** The withdraw on DATE at `hour`, and Britain's hold on the land from `after` hours later. */
const leave = (ring: LonLat[], o: { hour?: number; after?: number; captured?: boolean; nation?: string } = {}): Event[] => {
  const { hour = 0, after = 0, captured = true, nation = 'ITA' } = o;
  return [
    { date: DATE, hour, kind: 'withdraw', nation, ring, ...(captured ? { captured: true } : {}) },
    { date: DATE, hour: hour + after, kind: 'occupy', by: 'ENG', of: ['ITA'], ring },
  ];
};

/** The world of `events` on `seed` three hours in, its AI off, no British warfleet on the sea (nobody holds the landing's water). */
function still(events: Event[], seed: number): Sim {
  const sim = new Sim({ scenario: '1938h', seed, assets: assets1938(SIZE_1938.w) }, { events: [WAR, ...events] });
  sim.step(3, quiet);
  const w = sim.world;
  w.settings.aiEnabled = false;
  const gone: number[] = [];
  w.formations.forEach((f) => {
    if (w.formations.cols.nation[f] === ENG && w.isFleet(f)) gone.push(f);
  });
  for (const f of gone) destroyFormation(w, f);
  return sim;
}

const cellAt = (w: World, [lon, lat]: LonLat): number => {
  const [u, v] = project(lon, lat);
  return Math.floor(v * w.cells.h) * w.cells.w + Math.floor(u * w.cells.w);
};
const cellOf = (w: World, f: number): number => Math.floor(w.formations.cols.y[f]!) * w.cells.w + Math.floor(w.formations.cols.x[f]!);
const placeOf = (w: World, cell: number): LonLat => unproject(((cell % w.cells.w) + 0.5) / w.cells.w, (Math.floor(cell / w.cells.w) + 0.5) / w.cells.h) as LonLat;
const inBox = ([lon, lat]: LonLat, ring: LonLat[]): boolean => lon > ring[0]![0] && lon < ring[1]![0] && lat < ring[0]![1] && lat > ring[2]![1];
const port = (w: World, name: string): number => w.ports.findIndex((p) => p.name === name);

/** The port of East Africa at a place: its land cell. */
function portCell(w: World, at: LonLat): number {
  const [x, y] = [cellAt(w, at) % w.cells.w, Math.floor(cellAt(w, at) / w.cells.w)];
  let best = -1;
  let d2 = Infinity;
  for (const p of w.ports) {
    const d = (p.cell % w.cells.w - x) ** 2 + (Math.floor(p.cell / w.cells.w) - y) ** 2;
    if (d < d2) [best, d2] = [p.cell, d];
  }
  return best;
}

/**
 * `n` divisions of `nation` aboard one transport group of its at port `from`, bound for the port at `to`: the group and
 * the divisions put there first. The formations, the group, and the cell they are to land at (by the port, not always
 * the port's own).
 */
function aboard(w: World, nation: number, from: string, to: LonLat, n = 1): { fleet: number; divs: number[]; land: number } {
  const c = w.formations.cols;
  const i = port(w, from);
  // A port its nation holds (Germany's in Italy: lent it here).
  if (w.cells.controller[w.ports[i]!.cell] !== nation) w.setController(w.ports[i]!.cell, nation);
  const sea = portSeaOf(w)[i]!;
  let fleet = 0;
  w.formations.forEach((f) => {
    if (fleet === 0 && c.nation[f] === nation && w.isFleet(f) && transportRoom(w, f) > 0 && c.moving[f] !== 1 && ![...w.embarked.values()].some((e) => e.fleet === f)) fleet = f;
  });
  expect(fleet).toBeGreaterThan(0);
  [c.x[fleet], c.y[fleet]] = w.cellPoint(sea);
  c.moving[fleet] = 0;
  const divs: number[] = [];
  w.formations.forEach((f) => {
    if (divs.length < n && c.nation[f] === nation && w.rules?.templates[c.template[f]!]?.domain === Domain.land && !w.offLand(f) && !w.heroes.has(f) && c.strength[f]! * n <= transportRoom(w, fleet)) divs.push(f);
  });
  expect(divs.length).toBe(n);
  const [tx, ty] = w.cellPoint(portCell(w, to));
  for (const f of divs) {
    [c.x[f], c.y[f]] = w.cellPoint(w.ports[i]!.cell);
    c.moving[f] = 0;
    c.home[f] = 0;
    w.paths.delete(f);
    expect(orderLanding(w, f, tx, ty, fleet), `formation ${f} aboard`).toBe(true);
    expect(w.embarked.get(f)!.fleet).toBe(fleet);
  }
  const land = w.embarked.get(divs[0]!)!.land;
  for (const f of divs) expect(w.embarked.get(f)!.land).toBe(land);
  return { fleet, divs, land };
}

/** Steps until each of `fs` has come ashore, `hours` at the most: each one's landing, its hour and its cell (where it stands, if ashore already). */
function ashore(sim: Sim, fs: number[], hours: number): Map<number, { tick: number; cell: number }> {
  const out = new Map<number, { tick: number; cell: number }>();
  for (const f of fs) if (sim.world.formations.has(f) && !sim.world.embarked.has(f)) out.set(f, { tick: sim.tick, cell: cellOf(sim.world, f) });
  for (let h = 0; h < hours && out.size < fs.length; h++) {
    sim.step(1, (w) => {
      const ev = w.out.events;
      for (let k = 0; k < ev.length; k += 6) if (ev[k + 1] === EventKind.FormationLanded && fs.includes(ev[k + 2]!) && !out.has(ev[k + 2]!)) out.set(ev[k + 2]!, { tick: ev[k]!, cell: Math.floor(ev[k + 5]!) * w.cells.w + Math.floor(ev[k + 4]!) });
      quiet(w);
    });
  }
  return out;
}
/** The cells of East Africa a nation holds. */
function holds(w: World, n: number, ring: LonLat[] = EAST_AFRICA): number {
  let k = 0;
  for (let c = 0; c < w.cells.controller.length; c++) if (w.cells.controller[c] === n && inBox(placeOf(w, c), ring)) k++;
  return k;
}

/** The hours from Naples to Massawa, and to Assab, by a boat nothing is done to. */
function voyage(seed: number, to: LonLat): number {
  const sim = still([], seed);
  sim.step(24 - sim.tick, quiet);
  const { divs, land } = aboard(sim.world, ITA, 'Naples', to);
  const at = sim.tick;
  const got = ashore(sim, divs, 24 * 30).get(divs[0]!)!;
  expect(got.cell).toBe(land);
  expect(inBox(placeOf(sim.world, land), EAST_AFRICA)).toBe(true);
  return got.tick - at;
}

describe('the boats at sea for a land its nation is withdrawn from turn back (ROADMAP R246c)', () => {
  for (const seed of SEEDS) {
    // Swept: how far out they are (aboard in port, an hour, six, a day, four, two hours short of the landing), the hour of
    // the event, captured or not, one division aboard or two.
    it(`seed ${seed}: however far out, none lands there; each goes ashore on its nation's land off it, and it holds no cell of the land`, () => {
      const far = voyage(seed, MASSAWA);
      expect(far).toBeGreaterThan(5 * 24);
      const cases = [0, 1, 6, 24, 4 * 24, far - 2].map((out, k) => ({ out, hour: [0, 13, 0, 5, 23, 0][k]!, captured: k % 2 === 0, n: k % 3 === 0 ? 2 : 1 }));
      for (const { out, hour, captured, n } of cases) {
        const name = `${out} h out, hour ${hour}, ${captured ? 'captured' : 'withdrawn'}, ${n} aboard`;
        const due = DAY * 24 + hour;
        const sim = still(leave(EAST_AFRICA, { hour, captured }), seed);
        const w = sim.world;
        sim.step(due - out - sim.tick, quiet);
        const { fleet, divs, land } = aboard(w, ITA, 'Naples', MASSAWA, n);
        sim.step(out, quiet);
        for (const f of divs) expect(w.embarked.get(f)?.land, `${name}: aboard, bound for the land`).toBe(land);
        expect(holds(w, ITA), name).toBeGreaterThan(1000);
        // The withdraw's hour.
        sim.step(1, quiet);
        expect(w.track!.next).toBe(w.track!.events.length);
        expect(holds(w, ITA), name).toBe(0);
        const got = ashore(sim, divs, 24 * 15);
        for (const f of divs) {
          const g = got.get(f);
          expect(g, `${name}: formation ${f} ashore`).toBeDefined();
          expect(inBox(placeOf(w, g!.cell), EAST_AFRICA), `${name}: ashore at ${placeOf(w, g!.cell).map((x) => x.toFixed(1)).join(', ')}`).toBe(false);
          expect(w.cells.controller[g!.cell], name).toBe(ITA);
          expect(w.formations.has(f), name).toBe(true);
        }
        expect(w.formations.has(fleet)).toBe(true);
        expect(holds(w, ITA), name).toBe(0);
      }
    }, 600_000);

    it(`seed ${seed}: two hours out, the land its foe's two hours later: it makes for a port off the land, not for one of the land's still its nation's`, () => {
      const far = voyage(seed, MASSAWA);
      const sim = still(leave(EAST_AFRICA, { after: 2 }), seed);
      const w = sim.world;
      sim.step(DAY * 24 - (far - 2) - sim.tick, quiet);
      const { fleet, divs } = aboard(w, ITA, 'Naples', MASSAWA);
      sim.step(far - 2 + 1, quiet);
      // In the withdraw's hour the land is Italy's still.
      expect(w.cells.controller[portCell(w, ASSAB)]).toBe(ITA);
      const to = w.formations.cols.targetCell[fleet]!;
      expect(w.formations.cols.moving[fleet]).toBe(1);
      expect(inBox(placeOf(w, to), EAST_AFRICA), `bound for ${placeOf(w, to).map((x) => x.toFixed(1)).join(', ')}`).toBe(false);
      const got = ashore(sim, divs, 24 * 15).get(divs[0]!);
      expect(got && inBox(placeOf(w, got.cell), EAST_AFRICA)).toBe(false);
    }, 600_000);

    it(`seed ${seed}: one that goes aboard in the withdraw's own hour, after it, turns back in the next (R253a)`, () => {
      // The land its foe's an hour later (as the timeline's stages), in that hour, or its nation's still.
      const cases = [{ hour: 0, after: 1 }, { hour: 13, after: 1, captured: false }, { hour: 0, after: 24 }];
      for (const { hour, after, captured = true } of cases) {
        const name = `hour ${hour}, the land taken ${after} h after`;
        const sim = still(leave(EAST_AFRICA, { hour, after, captured }), seed);
        const w = sim.world;
        sim.step(DAY * 24 + hour - sim.tick, quiet);
        let boat: { fleet: number; divs: number[]; land: number } | undefined;
        let other: typeof boat;
        // The withdraw's hour: aboard at its end, as by an order given in it.
        sim.step(1, (x) => {
          boat = aboard(x, ITA, 'Naples', MASSAWA, 2);
          other = aboard(x, GER, 'Bari', MASSAWA);
          quiet(x);
        });
        const { divs, fleet, land } = boat!;
        expect(inBox(placeOf(w, land), EAST_AFRICA), name).toBe(true);
        for (const f of divs) expect(w.embarked.get(f)?.land, `${name}: aboard, bound for the land`).toBe(land);
        sim.step(1, quiet);
        for (const f of divs) expect(w.embarked.get(f)?.land ?? -1, `${name}: turned back`).toBe(-1);
        const got = ashore(sim, divs, 24 * 15);
        for (const f of divs) {
          const g = got.get(f);
          expect(g, `${name}: formation ${f} ashore`).toBeDefined();
          expect(inBox(placeOf(w, g!.cell), EAST_AFRICA), `${name}: ashore at ${placeOf(w, g!.cell).map((x) => x.toFixed(1)).join(', ')}`).toBe(false);
          expect(w.cells.controller[g!.cell], name).toBe(ITA);
        }
        expect(w.formations.has(fleet)).toBe(true);
        if (after < 24) expect(holds(w, ITA), name).toBe(0);
        // Germany's, aboard in that hour too, sails on.
        expect(ashore(sim, other!.divs, 24 * 20).get(other!.divs[0]!)?.cell, name).toBe(other!.land);
      }
    }, 600_000);

    it(`seed ${seed}: one that goes aboard an hour later for what its nation holds there still sails on (R253a)`, () => {
      const sim = still(leave(EAST_AFRICA, { after: 24 * 60 }), seed);
      const w = sim.world;
      sim.step(DAY * 24 + 1 - sim.tick, quiet);
      let boat: { divs: number[]; land: number } | undefined;
      sim.step(1, (x) => {
        boat = aboard(x, ITA, 'Naples', MASSAWA);
        quiet(x);
      });
      sim.step(2, quiet);
      expect(w.embarked.get(boat!.divs[0]!)?.land).toBe(boat!.land);
      expect(ashore(sim, boat!.divs, 24 * 15).get(boat!.divs[0]!)?.cell).toBe(boat!.land);
    }, 600_000);

    it(`seed ${seed}: one bound for a port beside that land, and another nation's bound for it, keep their course`, () => {
      const far = voyage(seed, ASSAB);
      for (const out of [6, far - 2]) {
        // Italy leaves Eritrea's north: the boat for Assab, outside it, lands at its hour and the port is Italy's still.
        const sim = still(leave(NORTH), seed);
        const w = sim.world;
        sim.step(DAY * 24 - out - sim.tick, quiet);
        const { divs, land } = aboard(w, ITA, 'Naples', ASSAB);
        expect(inBox(placeOf(w, land), NORTH)).toBe(false);
        const at = sim.tick;
        sim.step(out + 1, quiet);
        expect(w.embarked.get(divs[0]!)?.land, `${out} h out`).toBe(land);
        const got = ashore(sim, divs, 24 * 15).get(divs[0]!);
        expect(got?.cell, `${out} h out`).toBe(land);
        expect(got!.tick - at).toBe(far);
        expect(w.cells.controller[land]).toBe(ITA);
        expect(holds(w, ITA, NORTH)).toBe(0);
      }
      // Germany's, from a port of its own in Italy: not its army that leaves.
      const sim = still(leave(EAST_AFRICA), seed);
      const w = sim.world;
      sim.step(DAY * 24 - 6 - sim.tick, quiet);
      const { divs, land } = aboard(w, GER, 'Bari', MASSAWA);
      sim.step(7, quiet);
      expect(w.embarked.get(divs[0]!)?.land).toBe(land);
      expect(ashore(sim, divs, 24 * 15).get(divs[0]!)?.cell).toBe(land);
    }, 600_000);
  }
});
