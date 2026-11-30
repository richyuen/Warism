import { describe, expect, it } from 'vitest';
import { dayOfIso } from '../../src/shared/calendar';
import { EventKind } from '../../src/shared/events';
import type { TimelineEvent, TimelineFile } from '../../src/sim/data/schemas';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { destroyFormation } from '../../src/sim/systems/elements';
import { HOME_MARCH } from '../../src/sim/systems/movement';
import { Domain, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R250 and R255: the timeline's own events of a day, told in January 1938 on a world made ready for them.
// R250: formations were sent home in the first hour of a day whose later hours make them guests or foes again: at Italy's
// armistice the Allies of Libya and Sicily, at the Philippines' birth the Japanese. An idle formation on ground foreign to
// it is sent home at a day's first hour alone, so such a day's events begin in its second.
// R255: Belgium and Luxembourg, freed, fight Germany from their first day, their front with it held.

type Event = TimelineFile['events'][number];
const { w: W } = SIZE_1938;
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
/** The timeline's events of `dates`, told from 10 January 1938 on, as many days apart. */
const told = (dates: readonly string[], keep: (e: TimelineEvent) => boolean = () => true): Event[] =>
  TIMELINE_1938H.events
    .filter((e) => dates.includes(e.date) && keep(e))
    .map((e) => {
      const date = new Date(Date.UTC(1938, 0, 10 + dayOfIso(e.date) - dayOfIso(dates[0]!))).toISOString().slice(0, 10);
      // A hold's end, as long after its day.
      return e.kind === 'hold' ? { ...e, date, until: '1938-06-01' } : { ...e, date };
    });

function run(seed: number, ready: Event[], events: Event[]): Sim {
  const sim = new Sim({ scenario: '1938h', seed, assets: assets1938(W) }, { events: [...ready, ...events] });
  sim.step(8 * 24 + 12, quiet);
  for (const [wing] of [...sim.world.wingBase]) destroyFormation(sim.world, wing);
  return sim;
}

/** The land formations of `nations` sent home, or put on a march home, from 10 January to the 13th. */
function homeward(sim: Sim, nations: readonly string[]): string[] {
  const out: string[] = [];
  const c = sim.world.formations.cols;
  for (let h = 0; h < 4 * 24; h++) {
    sim.step(1, (w) => {
      const e = w.out.events;
      for (let i = 0; i < e.length; i += 6) if (e[i + 1] === EventKind.FormationSentHome) out.push(`${TAGS_1938H[e[i + 3]! - 1]} sent`);
      quiet(w);
    });
    sim.world.formations.forEach((i) => {
      if (c.home[i] === HOME_MARCH) out.push(`${TAGS_1938H[c.nation[i]! - 1]} marches`);
    });
  }
  return out.filter((x) => nations.some((n) => x.startsWith(n)));
}

const LIBYA: [number, number][] = [[9.0, 33.5], [25.2, 33.5], [25.2, 19.5], [9.0, 19.5]];
const SICILY: [number, number][] = [[12.2, 38.4], [15.7, 38.4], [15.7, 36.5], [12.2, 36.5]];
const ISLANDS: [number, number][] = [[116.0, 21.2], [127.0, 21.2], [127.0, 4.5], [116.0, 4.5]];

describe.each([1938, 5])('the hours of a day of events, seed %i', (seed) => {
  it("Italy's armistice: none of the Allies in Libya and Sicily sent home (R250)", () => {
    const sim = run(
      seed,
      [
        { date: '1938-01-02', kind: 'war', attackers: ['ITA'], defenders: ['ENG'] },
        { date: '1938-01-02', hour: 1, kind: 'join', nation: 'USA', beside: 'ENG', against: 'ITA' },
        { date: '1938-01-02', hour: 2, kind: 'hold', sides: [['ITA'], ['ENG', 'USA']], until: '1938-06-01' },
        { date: '1938-01-03', kind: 'withdraw', nation: 'ITA', ring: LIBYA, captured: true },
        { date: '1938-01-03', hour: 1, kind: 'occupy', by: 'ENG', of: ['ITA'], ring: LIBYA },
        { date: '1938-01-03', hour: 1, kind: 'withdraw', nation: 'ITA', ring: SICILY, captured: true },
        { date: '1938-01-03', hour: 2, kind: 'occupy', by: 'USA', of: ['ITA'], ring: SICILY },
        { date: '1938-01-04', kind: 'forces', nation: 'ENG', template: 'infantry_div', count: 3, at: [15.1, 31.9] },
        { date: '1938-01-04', kind: 'forces', nation: 'USA', template: 'infantry_div', count: 3, at: [13.75, 37.6] },
      ],
      told(['1943-09-08'], (e) => e.kind !== 'leave' || e.against !== 'SOV'),
    );
    const w = sim.world;
    const there = (): number => {
      let n = 0;
      const c = w.formations.cols;
      w.formations.forEach((i) => {
        if ((c.nation[i] === id('ENG') || c.nation[i] === id('USA')) && w.cells.owner[Math.floor(c.y[i]!) * W + Math.floor(c.x[i]!)] === id('ITA') && w.rules?.templates[c.template[i]!]?.domain === Domain.land) n++;
      });
      return n;
    };
    const before = there();
    expect(before).toBeGreaterThanOrEqual(6);
    expect(homeward(sim, ['ENG', 'USA'])).toEqual([]);
    expect(w.wars.atWar(id('ENG'), id('ITA'))).toBe(false);
    expect(there()).toBe(before);
  }, 120_000);

  it("the Philippines' birth: no Japanese sent home from them (R250)", () => {
    const sim = run(
      seed,
      [
        { date: '1938-01-02', kind: 'war', attackers: ['JAP'], defenders: ['USA'] },
        { date: '1938-01-02', hour: 1, kind: 'hold', sides: [['JAP'], ['USA']], until: '1938-06-01' },
        { date: '1938-01-03', kind: 'annex', annexer: 'JAP', target: 'PHI' },
        { date: '1938-01-04', kind: 'transfer', to: 'JAP', from: ['USA'], ring: ISLANDS },
        { date: '1938-01-04', kind: 'forces', nation: 'JAP', template: 'infantry_div_square', count: 3, at: [120.9, 15.5] },
      ],
      told(['1945-02-27'], (e) => e.kind !== 'forces'),
    );
    expect(sim.world.nations.cols.living[id('PHI')]).toBe(0);
    const out = homeward(sim, ['JAP']);
    expect(sim.world.wars.atWar(id('PHI'), id('JAP'))).toBe(true);
    expect(out).toEqual([]);
  }, 120_000);
});

describe('the Low Countries freed (R255)', () => {
  it('Belgium and Luxembourg at war with Germany from their birth, beside Britain, their front with it held', () => {
    const sim = run(
      1938,
      [
        { date: '1938-01-02', kind: 'war', attackers: ['GER'], defenders: ['ENG', 'FRA'] },
        { date: '1938-01-02', hour: 1, kind: 'hold', sides: [['GER'], ['ENG', 'FRA']], until: '1938-06-01' },
        { date: '1938-01-03', kind: 'annex', annexer: 'GER', target: 'BEL' },
        { date: '1938-01-03', kind: 'annex', annexer: 'GER', target: 'LUX' },
      ],
      told(['1944-09-04', '1944-09-10'], (e) => ['born', 'hold', 'join'].includes(e.kind)),
    );
    sim.step(10 * 24, quiet);
    const w = sim.world;
    for (const t of ['BEL', 'LUX']) {
      expect(w.nations.cols.living[id(t)], t).toBe(1);
      expect(w.wars.atWar(id(t), id('GER')), t).toBe(true);
      expect(w.holds(id(t), id('GER')), t).toBe(true);
      expect(w.wars.atWar(id(t), id('ENG')), t).toBe(false);
    }
    const held = (): number => w.cells.controller.reduce((n, o) => n + (o === id('BEL') || o === id('LUX') ? 1 : 0), 0);
    const before = held();
    expect(before).toBeGreaterThan(20);
    sim.step(20 * 24, quiet);
    expect(held()).toBe(before);
  }, 120_000);
});
