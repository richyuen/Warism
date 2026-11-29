import { describe, expect, it } from 'vitest';
import { staleFrontParts } from '../../src/sim/ai/operational';
import { unproject } from '../../src/sim/data/projection';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { neighbours4 } from '../../src/sim/nav/grid';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { destroyFormation } from '../../src/sim/systems/elements';
import { Domain, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R252a (ADR-1186; found by R252's test). The operational AI keeps the parts of the holders' fronts from tick to tick
// (PLAN 7.139), by the holder and the planner's enemies. While the historical track steers, a part also depends on what it
// was made for: a planner's own front has its held foes, a partner's has not (ADR-971), and a hold that begins or ends, a
// stage's days that open or close, change which. The kept part was not made again then, so a planner went on with a front as
// it was before the hold, and whoever planned first made the part for all. A game saved and loaded keeps no part: it went
// another way than the one played on (41 of 288 pairs of 15 days from the yearly starts). Now a part is kept by the foes it
// faces, which the planner works out each day: what they are to it does not go stale. And the one front of two allies held
// from their war's first day (the Phoney War), which was the partner's or not by who planned first, is.

const { w: W, h: H } = SIZE_1938;
const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const [FRA, GER, ENG] = [id('FRA'), id('GER'), id('ENG')];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
type Event = TimelineFile['events'][number];
const WAR: Event = { date: '1938-01-01', kind: 'war', attackers: ['GER'], defenders: ['FRA', 'ENG'] };
/** The front held: from the war's first day (the Phoney War's kind), or a day into it (frozen), until a date. */
const hold = (first: boolean, until = '1939-01-01'): Event => ({ date: first ? '1938-01-01' : '1938-01-02', hour: 1, kind: 'hold', sides: [['GER'], ['FRA', 'ENG']], until });
/** Eight British divisions put down at Verdun, three days' march from the line. */
const BEF: Event = { date: '1938-01-02', hour: 2, kind: 'forces', nation: 'ENG', template: 'infantry_div', count: 8, at: [5.38, 49.16] };
/** Germany's land on the Rhine: the Saar and the Palatinate, France's stage of 20 January, its days from the 13th. */
const RHINE: [number, number][] = [[6.2, 50.2], [8.6, 50.2], [8.6, 48.9], [6.2, 48.9]];
const STAGE: Event = { date: '1938-01-20', hour: 1, kind: 'occupy', by: 'FRA', of: ['GER'], ring: RHINE };
/** The worlds run, and for how many days. */
const WORLDS: [string, Event[], number][] = [
  ['a hold from a day into the war', [WAR, hold(false), BEF], 16],
  ['a hold from a day into the war, over on 14 January', [WAR, hold(false, '1938-01-14'), BEF], 20],
  ["a hold from the war's first day", [WAR, hold(true), BEF], 16],
  ["a hold from the war's first day, over on 14 January", [WAR, hold(true, '1938-01-14'), BEF], 20],
  ["a stage's days open on 13 January, and the stage of the 20th", [WAR, hold(false), BEF, STAGE], 24],
];
/** The seeds swept (ADR-829): the scenario's own and another. */
const SEEDS = [SEED_1938H, 7] as const;

const make = (events: Event[], seed: number): Sim => new Sim({ scenario: '1938h', seed, assets: assets1938(W) }, { events });

describe('a replay saved and loaded goes on as the one played on (ROADMAP R252a)', () => {
  for (const seed of SEEDS) {
    for (const [name, events, days] of WORLDS) {
      it(`seed ${seed}, ${name}: the same each day with the kept parts forgotten each hour, and from a save every four days`, () => {
        const kept = make(events, seed);
        const fresh = make(events, seed);
        let loaded = make(events, seed);
        let checked = 0;
        for (let t = 0; t < days * 24; t++) {
          // Saved at a day's first hour and in the middle of one, in turn.
          if (t % 192 === 0 || t % 192 === 109) {
            loaded = make(events, seed);
            loaded.load(new Uint8Array(kept.save()));
            expect(loaded.hash(), `hour ${t}, loaded`).toBe(kept.hash());
          }
          kept.step(1, quiet);
          loaded.step(1, quiet);
          fresh.world.frontParts = null;
          fresh.step(1, quiet);
          const stale = staleFrontParts(kept.world);
          if (stale >= 0) {
            checked++;
            expect(stale, `hour ${kept.tick}`).toBe(0);
          }
          if (kept.tick % 24 !== 0) continue;
          expect(fresh.hash(), `day ${kept.tick / 24}, none kept`).toBe(kept.hash());
          expect(loaded.hash(), `day ${kept.tick / 24}, from the save`).toBe(kept.hash());
        }
        expect(checked).toBeGreaterThan(100);
        expect(kept.world.steered).toBe(true);
      }, 600_000);
    }
  }
});

describe("whose front is whose while the track steers (ROADMAP R252a; ADR-971, ADR-1184's one front of two allies)", () => {
  /** The British in France by the line with Germany (within 40 km), of all in France. */
  const atTheLine = (w: World): [number, number] => {
    const { controller } = w.cells;
    const line: [number, number][] = [];
    for (let c = 0; c < controller.length; c++) {
      if (controller[c] !== FRA || !neighbours4(c, W, H, w.settings.loopingMap, []).some((q) => controller[q] === GER)) continue;
      line.push(unproject(((c % W) + 0.5) / W, (Math.floor(c / W) + 0.5) / H) as [number, number]);
    }
    const km = ([a, b]: readonly [number, number], [c, d]: readonly [number, number]): number => {
      const r = Math.PI / 180;
      const q = Math.sin(((b - d) * r) / 2) ** 2 + Math.cos(b * r) * Math.cos(d * r) * Math.sin(((a - c) * r) / 2) ** 2;
      return 12742 * Math.asin(Math.sqrt(q));
    };
    const c = w.formations.cols;
    let [near, all] = [0, 0];
    w.formations.forEach((f) => {
      if (c.nation[f] !== ENG || w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
      if (controller[Math.floor(c.y[f]!) * W + Math.floor(c.x[f]!)] !== FRA) return;
      const p = unproject(c.x[f]! / W, c.y[f]! / H) as [number, number];
      if (p[1] < 43 || p[0] > 9 || p[0] < -5) return;
      all++;
      if (line.some((q) => km(p, q) <= 40)) near++;
    });
    return [near, all];
  };
  const inFrance = (events: Event[], day: number): [number, number] => {
    const sim = make(events, SEED_1938H);
    sim.step(30, quiet);
    for (const [wing] of [...sim.world.wingBase]) destroyFormation(sim.world, wing);
    sim.step(day * 24 - sim.tick, quiet);
    return atTheLine(sim.world);
  };

  it("the British in France man the front held from the war's first day, and leave a frozen one to France", () => {
    const [near, all] = inFrance([WAR, hold(true), BEF], 14);
    expect(all).toBeGreaterThanOrEqual(8);
    expect(near, `${near} of ${all} by the line in the Phoney War`).toBeGreaterThanOrEqual(8);
    const [near2, all2] = inFrance([WAR, hold(false), BEF], 14);
    expect(all2).toBeGreaterThanOrEqual(8);
    expect(near2, `${near2} of ${all2} by a frozen line`).toBe(0);
  }, 600_000);

  it("a stage's days bring them to the line that was frozen, and the hold's end", () => {
    // Before the stage, which moves the line: the last of its days.
    const [near, all] = inFrance([WAR, hold(false), BEF, STAGE], 19);
    expect(near, `${near} of ${all} by the line in the stage's days`).toBeGreaterThanOrEqual(6);
    const [near2, all2] = inFrance([WAR, hold(false, '1938-01-14'), BEF], 22);
    expect(near2, `${near2} of ${all2} by the line after the hold`).toBeGreaterThanOrEqual(6);
  }, 600_000);
});
