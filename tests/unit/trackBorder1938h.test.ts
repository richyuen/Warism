import { afterEach, describe, expect, it } from 'vitest';
import { project } from '../../src/sim/data/projection';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { formationPath, marchTo, passageOf, waitsForFront } from '../../src/sim/systems/movement';
import { TRACK_PROBE } from '../../src/sim/track';
import { BorderAct, Domain, NOWHERE, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R265b (R244b, ADR-1195). Land is taken by the cells' holders, so across an ally's held front none is, whoever
// stands there; a way over a foe's land was shut by the marcher's own nation alone. South Africa's marches, free
// against Italy, stood for months on the Sudan's land before Italian East Africa's, the Sudan's front held. A way
// crosses no border that is closed where it crosses it; the foe's land stays open from every other.

const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const [GER, POL, CZS] = [id('GER'), id('POL'), id('CZS')];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
type Event = TimelineFile['events'][number];
const WAR: Event = { date: '1938-01-01', kind: 'war', attackers: ['GER'], defenders: ['POL', 'CZS'] };
const hold = (...b: string[]): Event => ({ date: '1938-01-01', hour: 1, kind: 'hold', sides: [['GER'], b], until: '1939-01-01' });
const RING: [number, number][] = [[14.0, 54.5], [19.0, 54.5], [19.0, 50.0], [14.0, 50.0]];
const STAGE: Event = { date: '1938-01-15', hour: 1, kind: 'occupy', by: 'GER', of: ['POL'], ring: RING };

afterEach(() => {
  TRACK_PROBE.holdsOff = false;
});

/** Germany at war with Poland and Czechoslovakia, three hours in, the AI off. */
function made(seed: number, ...events: Event[]): Sim {
  const sim = new Sim({ scenario: '1938h', seed, assets: assets1938(SIZE_1938.w) }, { events: [WAR, ...events] });
  sim.step(3, quiet);
  sim.world.settings.aiEnabled = false;
  return sim;
}
const cellAt = (w: World, lon: number, lat: number): number => {
  const [u, v] = project(lon, lat);
  return Math.floor(v * w.cells.h) * w.cells.w + Math.floor(u * w.cells.w);
};
const cellOf = (w: World, f: number): number => Math.floor(w.formations.cols.y[f]!) * w.cells.w + Math.floor(w.formations.cols.x[f]!);
/** The `nth` land formation of `n` set on `cell`, off any march. */
function placed(w: World, n: number, cell: number, nth = 0): number {
  const c = w.formations.cols;
  const all: number[] = [];
  w.formations.forEach((i) => {
    if (c.nation[i] === n && w.rules?.templates[c.template[i]!]?.domain === Domain.land && !w.offLand(i)) all.push(i);
  });
  const f = all[nth]!;
  expect(f).toBeDefined();
  c.x[f] = (cell % w.cells.w) + 0.5;
  c.y[f] = Math.floor(cell / w.cells.w) + 0.5;
  c.moving[f] = 0;
  c.home[f] = 0;
  w.paths.delete(f);
  return f;
}
/** The steps of a path from one nation's cell to another's. */
const steps = (w: World, path: Int32Array | null): string[] => {
  const ctl = w.cells.controller;
  const out: string[] = [];
  if (path) for (let i = 1; i < path.length; i++) if (ctl[path[i - 1]!] !== ctl[path[i]!]) out.push(`${TAGS_1938H[ctl[path[i - 1]!]! - 1]}>${TAGS_1938H[ctl[path[i]!]! - 1]}`);
  return out;
};
/** Poland's; Germany's; Germany's, and reached from Poland's land alone. */
const POZNAN: [number, number] = [16.9, 52.4];
const BRESLAU: [number, number] = [17.0, 51.1];
const PRUSSIA: [number, number] = [21.0, 54.2];

describe("a way and an ally's held border (ROADMAP R265b)", () => {
  for (const seed of [SEED_1938H, 7]) {
    it(`seed ${seed}: from the land of an ally whose front is held, round by a border that is open; to land behind that front alone, refused`, () => {
      const w = made(seed, hold('POL')).world;
      expect([w.holdsPlan(POL, GER), w.holdsPlan(CZS, GER)]).toEqual([true, false]);
      const f = placed(w, CZS, cellAt(w, ...POZNAN));
      expect(w.cells.controller[cellOf(w, f)]).toBe(POL);
      const go = (at: [number, number]): Int32Array | null => {
        const k = cellAt(w, ...at);
        expect(w.cells.controller[k], at.join()).toBe(GER);
        const ok = marchTo(w, f, (k % w.cells.w) + 0.5, Math.floor(k / w.cells.w) + 0.5);
        const path = ok ? formationPath(w, f) : null;
        w.formations.cols.moving[f] = 0;
        w.paths.delete(f);
        return path;
      };
      const way = go(BRESLAU);
      expect(way, 'a way to Breslau').not.toBeNull();
      expect(steps(w, way)).not.toContain('POL>GER');
      expect(steps(w, way)).toContain('CZS>GER');
      expect(go(PRUSSIA), "East Prussia, beyond Poland's border alone").toBeNull();
      // With no hold both are over Poland's border.
      TRACK_PROBE.holdsOff = true;
      expect(steps(w, go(BRESLAU))).toContain('POL>GER');
      expect(go(PRUSSIA)).not.toBeNull();
      TRACK_PROBE.holdsOff = false;
      // The other way round (ADR-1168): a guest whose own nation is held off is led over no border, its host's fought.
      const other = made(seed, hold('CZS')).world;
      expect(passageOf(other, CZS).ok[GER]).toBe(0);
      expect(passageOf(other, CZS).borders).toBeUndefined();
    }, 300_000);

    it(`seed ${seed}: under way onto the foe's land when the hold stands there, it does not wait; at its own free border it does as ever`, () => {
      const sim = made(seed, hold('POL'));
      const w = sim.world;
      const c = w.formations.cols;
      const f = placed(w, CZS, cellAt(w, 19.5, 53.2));
      expect(w.cells.controller[cellOf(w, f)]).toBe(POL);
      const k = cellAt(w, ...PRUSSIA);
      TRACK_PROBE.holdsOff = true;
      expect(marchTo(w, f, (k % w.cells.w) + 0.5, Math.floor(k / w.cells.w) + 0.5)).toBe(true);
      TRACK_PROBE.holdsOff = false;
      for (let h = 0; h < 40 * 24 && c.moving[f] === 1; h++) {
        sim.step(1, quiet);
        expect(waitsForFront(w, f), `hour ${w.tick}`).toBe(false);
      }
      expect([c.moving[f], w.cells.controller[cellOf(w, f)]]).toEqual([0, POL]);
      // Its own nation's border, free: the march waits there for the front, as in any war (PLAN 1.14).
      const g = placed(w, CZS, cellAt(w, 16.6, 49.9), 1);
      expect(w.cells.controller[cellOf(w, g)]).toBe(CZS);
      const b = cellAt(w, ...BRESLAU);
      expect(marchTo(w, g, (b % w.cells.w) + 0.5, Math.floor(b / w.cells.w) + 0.5)).toBe(true);
      let waited = false;
      for (let h = 0; h < 20 * 24 && !waited; h++) {
        sim.step(1, quiet);
        waited = c.moving[g] === 1 && waitsForFront(w, g);
      }
      expect(waited, 'at its own free border').toBe(true);
    }, 300_000);

    it(`seed ${seed}: in the days of a stage between the ally and the foe the border is open to ways, and closed again after`, () => {
      const sim = made(seed, hold('POL'), STAGE);
      const w = sim.world;
      const closed = (): number => {
        const pass = passageOf(w, CZS);
        return pass.borders?.[POL * pass.ok.length + GER] ?? 0;
      };
      expect(closed()).toBe(1);
      let opened = false;
      for (let h = 0; h < 14 * 24 && !opened; h++) {
        sim.step(1, quiet);
        if (w.holdsPlan(POL, GER)) continue;
        opened = true;
        expect(w.closed(POL, NOWHERE, GER, NOWHERE, BorderAct.plan)).toBe(false);
        expect(closed()).toBe(0);
      }
      expect(opened, "the stage's days").toBe(true);
      sim.step(15 * 24 - sim.tick, quiet);
      expect(closed()).toBe(1);
    }, 300_000);
  }

  it('a world whose track has ended has no closed border', () => {
    const w = made(SEED_1938H, hold('POL')).world;
    expect(passageOf(w, CZS).borders).toBeDefined();
    w.track!.ended = true;
    expect(passageOf(w, CZS).borders).toBeUndefined();
  }, 300_000);
});
