import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { isLand } from '../../src/shared/terrain';
import { project, unproject } from '../../src/sim/data/projection';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { destroyFormation } from '../../src/sim/systems/elements';
import { HOME_MARCH, orderMove, stepPlace } from '../../src/sim/systems/movement';
import { spawnPoint } from '../../src/sim/systems/production';
import { Domain, PlayerOrderKind, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R251 (ADR-1188; found by R247's read). A peace, a birth or a transfer of the timeline's leaves armies strangers
// where they stand: on the ground of a nation at peace with theirs. They marched home unfed (ADR-169), 2 % of their men a
// day: 22k of 155k Americans and 146k of 3.1m Soviets in May 1945, 178k Soviets from Finland in March 1940, and from farther
// than 80 cells on foot to their capital however far (the French of Korea through China, Mongolia and the Soviet Union). Now,
// while the track steers, a formation is fed on ground foreign to it, and from farther, or with a war across its way, it goes
// home at once. Every other world is as it was.

const { w: W, h: H } = SIZE_1938;
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
type Event = TimelineFile['events'][number];
/** The seeds swept (ADR-829): the scenario's own and another. */
const SEEDS = [SEED_1938H, 7] as const;

type Put = { name: string; f: number; n: number; men: number };
const cellOf = (w: World, f: number): number => Math.floor(w.formations.cols.y[f]!) * W + Math.floor(w.formations.cols.x[f]!);
const onGround = (w: World, f: number): string => TAGS_1938H[w.cells.controller[cellOf(w, f)]! - 1] ?? '-';
const place = (w: World, f: number): string => unproject(w.formations.cols.x[f]! / W, w.formations.cols.y[f]! / H).map((v) => v.toFixed(1)).join(', ');

/** The world of a timeline (null: of 1938, with no track), its AI off from the third hour and no wings: their strikes would cost men. */
function world(timeline: TimelineFile | null, seed: number): Sim {
  const sim = timeline ? new Sim({ scenario: '1938h', seed, assets: assets1938(W) }, timeline) : new Sim({ scenario: '1938', seed, assets: assets1938(W) });
  sim.step(3, quiet);
  sim.world.settings.aiEnabled = false;
  for (const [wing] of [...sim.world.wingBase]) destroyFormation(sim.world, wing);
  return sim;
}
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
/** The land cell of `holder`'s nearest the place. */
function cellNear(w: World, [lon, lat]: readonly [number, number], holder: number): number {
  const [u, v] = project(lon, lat);
  const [x0, y0] = [Math.floor(u * W), Math.floor(v * H)];
  let best = -1;
  let bd = Infinity;
  for (let y = y0 - 15; y <= y0 + 15; y++) {
    for (let x = x0 - 15; x <= x0 + 15; x++) {
      const k = y * W + x;
      const d = Math.hypot(x - x0, y - y0);
      if (d < bd && w.cells.controller[k] === holder && isLand(w.cells.terrain[k]!)) [best, bd] = [k, d];
    }
  }
  if (best < 0) throw new Error(`no land of ${TAGS_1938H[holder - 1]} near ${lon}, ${lat}`);
  return best;
}
/** A land formation of `tag` put in the middle of `host`'s land at the place, off any march, fed. */
function put(w: World, tag: string, host: string, at: readonly [number, number], used: Set<number>): Put {
  const c = w.formations.cols;
  let f = -1;
  w.formations.forEach((k) => {
    if (f < 0 && c.nation[k] === id(tag) && w.rules?.templates[c.template[k]!]?.domain === Domain.land && !w.offLand(k) && !w.heroes.has(k) && !used.has(k)) f = k;
  });
  if (f < 0) throw new Error(`no land formation of ${tag} left`);
  used.add(f);
  const cell = cellNear(w, at, id(host));
  c.x[f] = (cell % W) + 0.5;
  c.y[f] = Math.floor(cell / W) + 0.5;
  c.moving[f] = 0;
  c.engaged[f] = 0;
  c.retreat[f] = 0;
  c.home[f] = 0;
  c.supply[f] = 1;
  w.paths.delete(f);
  return { name: `${tag} in ${host}`, f, n: id(tag), men: c.strength[f]! };
}
/**
 * To the midnight `days` on: of each, how it went ('stays', 'sent home' by the event, 'marches home'), the least supply it
 * had on another's ground, the hours it was there, whether it stands at its spawn point in the end.
 */
function through(sim: Sim, all: Put[], days: number): Map<string, { went: string; supply: number; hours: number; atHome: boolean; own: boolean; men: number; at: string }> {
  const w = sim.world;
  const c = w.formations.cols;
  const out = new Map(all.map((p) => [p.name, { went: 'stays', supply: 1, hours: 0, atHome: false, own: false, men: 0, at: '' }]));
  const end = (Math.ceil(sim.tick / 24) + days) * 24;
  while (sim.tick < end) {
    sim.step(1, (x) => {
      const ev = x.out.events;
      for (let i = 0; i < ev.length; i += 6) if (ev[i + 1] === EventKind.FormationSentHome) for (const p of all) if (p.f === ev[i + 2] && out.get(p.name)!.went === 'stays') out.get(p.name)!.went = 'sent home';
      quiet(x);
    });
    for (const p of all) {
      const o = out.get(p.name)!;
      if (!w.formations.has(p.f)) continue;
      if (c.home[p.f] === HOME_MARCH && o.went === 'stays') o.went = 'marches home';
      if (onGround(w, p.f) === TAGS_1938H[p.n - 1]) continue;
      o.hours++;
      o.supply = Math.min(o.supply, c.supply[p.f]!);
    }
  }
  for (const p of all) {
    const o = out.get(p.name)!;
    const s = spawnPoint(w, p.n)!;
    o.atHome = Math.hypot(c.x[p.f]! - s[0], c.y[p.f]! - s[1]) < 1;
    o.own = onGround(w, p.f) === TAGS_1938H[p.n - 1];
    o.men = c.strength[p.f]!;
    o.at = place(w, p.f);
  }
  return out;
}

describe('an army the timeline leaves a stranger where it stands (ROADMAP R251)', () => {
  const PEACE = (b: string, hour: number): Event => ({ date: '1938-01-05', hour, kind: 'peace', a: 'GER', b, terms: 'white' });
  const FORCES = (nation: string, count: number, at: [number, number]): Event => ({ date: '1938-01-02', hour: 1, kind: 'forces', nation, template: 'infantry_div', count, at });
  // Held, so that the march is not fought on (France and Britain are at war with Germany to the end).
  const WAR: Event[] = [
    { date: '1938-01-01', kind: 'war', attackers: ['GER'], defenders: ['FRA', 'BEL', 'NED', 'ENG'] },
    { date: '1938-01-01', hour: 1, kind: 'hold', sides: [['GER'], ['FRA', 'BEL', 'NED', 'ENG']], until: '1939-01-01' },
    // By Liège, whose nearest French cell is the Givet salient's, off France's network.
    FORCES('FRA', 2, [5.57, 50.63]),
    FORCES('FRA', 2, [4.65, 52.4]),
  ];
  // The hours of a day the peace comes in: a day's first, those of the timeline's, its middle, its last.
  for (const seed of SEEDS) {
    for (const hour of [0, 1, 6, 13, 23]) {
      it(`seed ${seed}, its war's end at hour ${hour}: fed on the ally's ground and on the way, home with its men`, () => {
        const sim = world({ events: [...WAR, PEACE('BEL', hour), PEACE('NED', hour)] }, seed);
        const w = sim.world;
        const c = w.formations.cols;
        sim.step(4 * 24 + hour - sim.tick, quiet);
        const army: Put[] = [];
        w.formations.forEach((f) => {
          if (c.nation[f] !== id('FRA') || w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
          if (['BEL', 'NED'].includes(onGround(w, f))) army.push({ name: `${f}, ${onGround(w, f)}`, f, n: id('FRA'), men: c.strength[f]! });
        });
        expect(army.length).toBe(4);
        for (const p of army) expect(c.supply[p.f]!, `${p.name}, in the war`).toBe(1);
        const went = through(sim, army, 32);
        expect(w.wars.sameSide(id('FRA'), id('BEL')) || w.wars.sameSide(id('FRA'), id('NED'))).toBe(false);
        expect(w.steered).toBe(true);
        for (const p of army) {
          const o = went.get(p.name)!;
          expect(`${p.name}: ${o.went}, home ${o.own}`, o.at).toBe(`${p.name}: marches home, home true`);
          expect(o.hours, `${p.name}, hours on another's ground`).toBeGreaterThan(24);
          expect(o.supply, `${p.name}, its least supply there`).toBe(1);
          expect(o.men / p.men, `${p.name}, its men`).toBeGreaterThanOrEqual(1);
        }
      }, 300_000);

      it(`seed ${seed}, its war's end at hour ${hour}: a march the AI ordered ends in a way home but where it leads home, the timeline's own order is carried out first; over the sea it is sent home off its march`, () => {
        const sim = world({ events: [...WAR.slice(0, 2), FORCES('FRA', 1, [4.65, 52.4]), FORCES('ENG', 2, [4.35, 50.85]), FORCES('FRA', 1, [6.0, 51.9]), FORCES('FRA', 1, [5.57, 50.63]), PEACE('BEL', hour), PEACE('NED', hour)] }, seed);
        const w = sim.world;
        const c = w.formations.cols;
        sim.step(3 * 24 - sim.tick, quiet);
        const of = (tag: string, near: readonly [number, number]): Put[] => {
          const [u, v] = project(...near);
          const out: Put[] = [];
          w.formations.forEach((f) => {
            if (c.nation[f] === id(tag) && w.rules?.templates[c.template[f]!]?.domain === Domain.land && !w.offLand(f) && Math.hypot(c.x[f]! - u * W, c.y[f]! - v * H) < 3) out.push({ name: `${tag} ${out.length} at ${near}`, f, n: id(tag), men: c.strength[f]! });
          });
          return out;
        };
        const ordered = of('FRA', [4.65, 52.4]);
        const british = of('ENG', [4.35, 50.85]);
        const told = of('FRA', [6.0, 51.9]);
        const bound = of('FRA', [5.57, 50.63]);
        expect([ordered.length, british.length, told.length, bound.length]).toEqual([1, 2, 1, 1]);
        // To Groningen: the AI's, whose orders name no nation, and the timeline's, as its `redeploy` gives one. A Briton to Antwerp.
        // From Liège to Orléans, the AI's too: off that ground by itself.
        const to = (p: Put, lon: number, lat: number, theirs: boolean): void => {
          const [u, v] = project(lon, lat);
          expect(orderMove(w, p.f, u * W, v * H)).toBe(true);
          if (theirs) w.playerOrders.set(p.f, { kind: PlayerOrderKind.march, until: 0, through: false });
        };
        sim.step(4 * 24 + hour - sim.tick - 2, quiet);
        to(ordered[0]!, 6.57, 53.2, false);
        to(told[0]!, 6.57, 53.2, true);
        to(british[0]!, 4.4, 51.2, false);
        to(bound[0]!, 1.9, 47.9, false);
        const target = c.targetCell[bound[0]!.f]!;
        sim.step(4 * 24 + hour - sim.tick, quiet);
        const marching = (p: Put): string => (c.moving[p.f] === 1 ? (c.home[p.f] === HOME_MARCH ? 'marches home' : 'marches on') : 'stands');
        expect([ordered[0]!, told[0]!, british[0]!, bound[0]!].map(marching)).toEqual(['marches on', 'marches on', 'marches on', 'marches on']);
        expect(onGround(w, bound[0]!.f)).toBe('BEL');
        // The next midnight's hour.
        sim.step((hour === 0 ? 4 : 5) * 24 + 1 - sim.tick, quiet);
        expect([ordered[0]!, told[0]!, bound[0]!].map(marching)).toEqual(['marches home', 'marches on', 'marches on']);
        expect(c.targetCell[bound[0]!.f]).toBe(target);
        for (const p of british) {
          expect(`${onGround(w, p.f)}, ${marching(p)}`).toBe('ENG, stands');
          const s = spawnPoint(w, p.n)!;
          expect(Math.hypot(c.x[p.f]! - s[0], c.y[p.f]! - s[1])).toBeLessThan(1);
        }
        const at = british.map((p) => place(w, p.f));
        sim.step(30 * 24, quiet);
        expect(british.map((p) => place(w, p.f))).toEqual(at);
        expect(bound.map((p) => Math.floor(c.y[p.f]!) * W + Math.floor(c.x[p.f]!))).toEqual([target]);
        for (const p of [...ordered, ...told, ...bound]) {
          expect(`${p.name}: ${onGround(w, p.f)}, ${marching(p)}, ${c.supply[p.f]}`).toBe(`${p.name}: FRA, stands, 1`);
          expect(c.strength[p.f]! / p.men, `${p.name}, its men`).toBeGreaterThanOrEqual(1);
        }
      }, 300_000);
    }
  }

  it("a march home that a new war catches on the foe's ground is fed there no more", () => {
    const sim = world({ events: [...WAR.slice(0, 2), FORCES('FRA', 2, [4.65, 52.4]), PEACE('NED', 1), { date: '1938-01-08', kind: 'war', attackers: ['FRA'], defenders: ['NED'] }] }, SEED_1938H);
    const w = sim.world;
    const c = w.formations.cols;
    sim.step(6 * 24 + 23 - sim.tick, quiet);
    const army: number[] = [];
    // No Dutch army: what is read is the march, not a fight.
    for (const f of [...w.formations.ids()]) {
      const land = w.rules?.templates[c.template[f]!]?.domain === Domain.land;
      if (c.nation[f] === id('NED') && land) destroyFormation(w, f);
      else if (c.nation[f] === id('FRA') && land && onGround(w, f) === 'NED') army.push(f);
    }
    expect(army.map((f) => `${c.home[f]} ${c.supply[f]}`)).toEqual([`${HOME_MARCH} 1`, `${HOME_MARCH} 1`]);
    sim.step(12, quiet);
    expect(w.wars.atWar(id('FRA'), id('NED'))).toBe(true);
    for (const f of army) {
      expect(`${onGround(w, f)} ${c.home[f]}`).toBe(`NED ${HOME_MARCH}`);
      expect(c.supply[f]).toBeLessThan(0.5);
    }
  }, 300_000);

  // Where strangers stand: far from home over land, behind a war, over the sea.
  const FAR: [string, string, [number, number]][] = [['BEL', 'CHI', [104.1, 30.7]], ['FRA', 'MON', [106.9, 47.9]], ['NED', 'AFG', [69.2, 34.5]], ['POR', 'IRN', [51.4, 35.7]]];
  /** The Netherlands' war with every neighbour of Luxembourg's. */
  const BARRED: Event[] = [{ date: '1938-01-01', kind: 'war', attackers: ['NED'], defenders: ['BEL', 'GER', 'FRA'] }, { date: '1938-01-01', hour: 1, kind: 'hold', sides: [['NED'], ['BEL', 'GER', 'FRA']], until: '1939-01-01' }];
  const strangers = (w: World): Put[] => {
    const used = new Set<number>();
    return [...FAR.map(([tag, host, at]) => put(w, tag, host, at, used)), put(w, 'NED', 'LUX', [6.1, 49.7], used), put(w, 'USA', 'DEN', [9.5, 56.0], used)];
  };
  for (const seed of SEEDS) {
    for (const hour of [0, 7, 23]) {
      it(`seed ${seed}, from hour ${hour}: from farther than the march home's reach, or with a war across its way, it goes home at once`, () => {
        const sim = world({ events: BARRED }, seed);
        const w = sim.world;
        sim.step(3 * 24 + hour - sim.tick, quiet);
        const all = strangers(w);
        expect(all.length).toBeGreaterThanOrEqual(5);
        const went = through(sim, all, 2);
        for (const p of all) {
          const o = went.get(p.name)!;
          expect(`${p.name}: ${o.went}, at its spawn point ${o.atHome}`, o.at).toBe(`${p.name}: sent home, at its spawn point true`);
          expect(o.men / p.men, `${p.name}, its men`).toBeGreaterThanOrEqual(1);
        }
      }, 300_000);
    }
  }

  // ROADMAP R257d (found by R257's checker): the Indians on their last step from Syria into Palestine, at war beside Britain,
  // were set down in India in the first hour of the armistice of Acre (14 July 1941).
  for (const hour of [0, 13]) {
    it(`its war's end at hour ${hour}: one in the middle of its step off that ground, to the land of one beside it, makes the step and stands there`, () => {
      const other: Event[] = [
        { date: '1938-01-01', kind: 'war', attackers: ['ITA'], defenders: ['FRA', 'ENG'] },
        { date: '1938-01-01', hour: 1, kind: 'hold', sides: [['ITA'], ['FRA', 'ENG']], until: '1939-01-01' },
      ];
      const sim = world({ events: [...WAR.slice(0, 2), ...other, FORCES('ENG', 2, [4.35, 50.85]), PEACE('BEL', hour), PEACE('NED', hour)] }, SEED_1938H);
      const w = sim.world;
      const c = w.formations.cols;
      const { controller, terrain } = w.cells;
      const of = (tag: string, k: number): boolean => controller[k] === id(tag) && isLand(terrain[k]!);
      sim.step(5 * 24 + (hour === 0 ? -24 : 0) - 1 - sim.tick, quiet);
      // From Belgium over a cell of France's into Belgium again; and from Belgium into Belgium.
      const way = (over: string): [number, number, number] => {
        for (let b = 2 * W; b < W * (H - 2); b++) {
          if (!of(over, b)) continue;
          const ends = [b - 1, b + 1, b - W, b + W].filter((k) => of('BEL', k));
          if (ends.length >= 2) return [ends[0]!, b, ends[1]!];
        }
        throw new Error(`no way over ${over}'s land`);
      };
      const army: number[] = [];
      w.formations.forEach((f) => void (c.nation[f] === id('ENG') && w.rules?.templates[c.template[f]!]?.domain === Domain.land && !w.offLand(f) && onGround(w, f) === 'BEL' && army.push(f)));
      expect(army.length).toBe(2);
      const men = army.map((f) => c.strength[f]!);
      const ways = [way('FRA'), way('BEL')];
      army.forEach((f, i) => {
        const path = ways[i]!;
        [c.x[f], c.y[f]] = w.cellPoint(path[0]);
        c.moving[f] = 1;
        c.home[f] = 0;
        c.retreat[f] = 0;
        c.originCell[f] = path[0];
        c.targetCell[f] = path[2];
        c.pathStep[f] = 0;
        c.stepFrac[f] = 0.5;
        w.paths.set(f, Int32Array.from(path));
      });
      // The midnight's hour, the hour after it.
      sim.step(2, quiet);
      expect(w.tick % 24).toBe(1);
      expect([w.wars.sameSide(id('ENG'), id('FRA')), w.wars.sameSide(id('ENG'), id('BEL'))]).toEqual([true, false]);
      expect(`${c.moving[army[0]!]} ${c.home[army[0]!]}`).toBe('1 0');
      expect(`${onGround(w, army[1]!)} ${c.moving[army[1]!]}`).toBe('ENG 0');
      sim.step(23, quiet);
      expect(`${cellOf(w, army[0]!)}: ${onGround(w, army[0]!)}, ${c.moving[army[0]!]}`).toBe(`${ways[0]![1]}: FRA, 0`);
      sim.step(5 * 24, quiet);
      expect(onGround(w, army[0]!)).toBe('FRA');
      for (const [i, f] of army.entries()) expect(c.strength[f]! / men[i]!).toBeGreaterThanOrEqual(1);
    }, 300_000);
  }

  it("a march along its own border whose place is over the neighbour's cell at midnight goes on", () => {
    /** The steps between two cells of one nation's whose way passes over a third, of another's at peace with it: from, to, whose. */
    const steps = (w: World): [number, number, number][] => {
      const out: [number, number, number][] = [];
      const { controller, terrain } = w.cells;
      const lord = w.nations.cols.overlord;
      const foreign = (n: number, k: number): boolean => {
        const h = controller[k]!;
        return h !== 0 && h !== n && !w.wars.atWar(n, h) && (lord[n] || n) !== (lord[h] || h);
      };
      for (let a = 2 * W; a < W * (H - 2); a++) {
        const n = controller[a]!;
        if (n === 0 || !isLand(terrain[a]!) || ![a - 1, a + 1, a - W, a + W, a + 2, a + 2 * W].some((k) => foreign(n, k))) continue;
        for (const b of [a + 1, a + W, a + W + 1, a + W - 1]) {
          if (controller[b] !== n || !isLand(terrain[b]!)) continue;
          for (let s = 1; s < 40; s++) {
            const [x, y] = stepPlace(w, a, b, s / 40);
            if (!foreign(n, Math.floor(y) * W + Math.floor(x))) continue;
            out.push([a, b, n]);
            break;
          }
        }
      }
      return out;
    };
    const make = (): Sim => {
      const sim = world({ events: [] }, SEED_1938H);
      sim.step(24 - sim.tick, quiet);
      return sim;
    };
    const all = steps(make().world);
    /** A formation of its nation's at each step's beginning (-1: none left), off any march. */
    const set = (w: World): number[] => {
      const c = w.formations.cols;
      const used = new Set<number>();
      return all.map(([a, , n]) => {
        let f = -1;
        w.formations.forEach((k) => {
          if (f < 0 && c.nation[k] === n && w.rules?.templates[c.template[k]!]?.domain === Domain.land && !w.offLand(k) && !w.heroes.has(k) && !used.has(k)) f = k;
        });
        if (f < 0) return -1;
        used.add(f);
        [c.x[f], c.y[f]] = w.cellPoint(a);
        c.moving[f] = 0;
        c.home[f] = 0;
        w.paths.delete(f);
        return f;
      });
    };
    const go = (w: World, f: number, i: number): void => void orderMove(w, f, (all[i]![1] % W) + 0.5, Math.floor(all[i]![1] / W) + 0.5);
    const over = (w: World, f: number, i: number): boolean => w.formations.cols.moving[f] === 1 && ![0, all[i]![2]].includes(w.cells.controller[cellOf(w, f)]!);
    // The hour after its order at which each is first over that cell.
    const first = make();
    const trial = set(first.world);
    trial.forEach((f, i) => f >= 0 && go(first.world, f, i));
    const hours = new Map<number, number>();
    for (let k = 1; k <= 23; k++) {
      first.step(1, quiet);
      trial.forEach((f, i) => {
        if (f >= 0 && !hours.has(i) && over(first.world, f, i)) hours.set(i, k);
      });
    }
    expect(hours.size, 'steps over a corner').toBeGreaterThanOrEqual(5);
    // Again, each ordered so many hours before a midnight.
    const sim = make();
    const w = sim.world;
    const c = w.formations.cols;
    const f = set(w);
    for (let k = 23; k >= 1; k--) {
      sim.step(3 * 24 - k - sim.tick, quiet);
      for (const [i, h] of hours) if (h === k) go(w, f[i]!, i);
    }
    sim.step(3 * 24 - sim.tick, quiet);
    const there = [...hours.keys()].filter((i) => over(w, f[i]!, i));
    expect(there.length, 'over a corner at the midnight').toBeGreaterThanOrEqual(5);
    sim.step(1, quiet);
    for (const i of there) {
      const b = all[i]![1];
      const near = Math.hypot(c.x[f[i]!]! - (b % W) - 0.5, c.y[f[i]!]! - Math.floor(b / W) - 0.5) < 4;
      expect(`${TAGS_1938H[all[i]![2] - 1]}: home ${c.home[f[i]!]}, on its way or there ${near && (c.moving[f[i]!] === 0 || c.targetCell[f[i]!] === b)}`).toBe(`${TAGS_1938H[all[i]![2] - 1]}: home 0, on its way or there true`);
    }
  }, 300_000);

  const OTHERS: [string, () => Sim][] = [
    ['with no track', () => world(null, SEED_1938H)],
    ["after the track's end", () => world({ end: '1938-01-03', events: [] }, SEED_1938H)],
  ];
  for (const [name, make] of OTHERS) {
    it(`a world ${name}: the march home is on foot however far, as before (ADR-169), and fed (R256, ADR-1202)`, () => {
      const sim = make();
      const w = sim.world;
      sim.step(4 * 24 - sim.tick, quiet);
      expect(w.steered).toBe(false);
      const used = new Set<number>();
      const all = [...FAR.map(([tag, host, at]) => put(w, tag, host, at, used)), put(w, 'FRA', 'BEL', [5.57, 50.63], used)];
      const went = through(sim, all, 3);
      for (const p of all) {
        const o = went.get(p.name)!;
        expect(`${p.name}: ${o.went}, at its spawn point ${o.atHome}`, o.at).toBe(`${p.name}: marches home, at its spawn point false`);
        expect(o.supply, `${p.name}, its least supply`).toBe(1);
      }
    }, 300_000);
  }
});
