import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { wantsFerry } from '../../src/sim/ai/economic';
import { STAGGER } from '../../src/sim/ai/strategic';
import { project } from '../../src/sim/data/projection';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { neighbours4 } from '../../src/sim/nav/grid';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { transportRoom } from '../../src/sim/systems/amphibious';
import { destroyFormation } from '../../src/sim/systems/elements';
import { musterPoint, spawnPoint } from '../../src/sim/systems/production';
import { frontierOf, onFrozenFront } from '../../src/sim/systems/territory';
import { navOf, portSeaOf, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R253 (ADR-1184; found by R248a's read). While the historical track steers, the AI shipped its army to the fronts
// the timeline holds, and raised its new divisions for them: the ferry's front was a nation's own cells, else its allies',
// beside any foe (ADR-612, ADR-617), and a new division's theatre the same (ADR-619). American divisions stood at
// Chittagong before the Raj's frozen front with Japan (22 to 72 of 122 to 131 on 1 June 1944 on seeds 1938 and 1 to 5),
// British ones were raised at Gibraltar for every held front of Europe, Asia and Africa, with neutral Spain between. Now a
// front the timeline holds is none to ship to, to want transports for or to raise for: an ally's it holds, or any with a foe
// the nation's own front with is frozen, but for one front of the two held from their war's first day (the Phoney War); and
// of a nation's own, none it has frozen, but to raise for in a city of its own that reaches it by land (Japan's in Korea).

const { w: W, h: H } = SIZE_1938;
const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const ENG = id('ENG');
const FRA = id('FRA');
const GER = id('GER');
const ITA = id('ITA');
const JAP = id('JAP');
const SUD = id('SUD');
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
type Event = TimelineFile['events'][number];
const war = (by: string, ...on: string[]): Event => ({ date: '1938-01-01', kind: 'war', attackers: [by], defenders: on });
/** A hold from the war's first day (`first`: the Phoney War's kind), or of the war in progress: a frozen front. */
const hold = (first: boolean, by: string, ...on: string[]): Event => ({ date: first ? '1938-01-01' : '1938-01-02', hour: 1, kind: 'hold', sides: [[by], on], until: '1939-01-01' });

/** The world of `events` thirty hours in: every event applied. */
function world(...events: Event[]): Sim {
  const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(W) }, { events });
  sim.step(30, quiet);
  // No wings: their strikes would move the war.
  for (const [wing] of [...sim.world.wingBase]) destroyFormation(sim.world, wing);
  return sim;
}

const beside = (w: World, n: number, k: number): boolean =>
  neighbours4(k, W, H, w.settings.loopingMap, []).some((q) => w.cells.controller[q] !== 0 && w.wars.atWar(n, w.cells.controller[q]!));
/** Nation `n`'s cells beside an enemy. */
const frontOf = (w: World, n: number): number[] => [...frontierOf(w)].filter((k) => w.cells.controller[k] === n && beside(w, n, k));
const cellAt = (p: readonly [number, number]): number => Math.floor(p[1]) * W + Math.floor(p[0]);
const cellOf = (lon: number, lat: number): number => {
  const [u, v] = project(lon, lat);
  return Math.floor(v * H) * W + Math.floor(u * W);
};

/** Britain's army one division at Glasgow, and one transport group on that port's water: the two. */
function army(w: World): { div: number; tp: number } {
  const c = w.formations.cols;
  const glasgow = w.ports.findIndex((p) => p.name === 'Glasgow');
  const groups: number[] = [];
  const divisions: number[] = [];
  w.formations.forEach((f) => {
    if (c.nation[f] !== ENG || w.offLand(f)) {
      if (c.nation[f] === ENG && w.isFleet(f) && transportRoom(w, f) > 0) groups.push(f);
    } else if (!w.isFleet(f) && !w.isWing(f)) divisions.push(f);
  });
  const [tp, ...others] = groups;
  const div = divisions.find((f) => c.strength[f]! <= transportRoom(w, tp!))!;
  for (const f of [...others, ...divisions]) if (f !== div) destroyFormation(w, f);
  [c.x[div], c.y[div]] = w.cellPoint(w.ports[glasgow]!.cell);
  c.moving[div] = 0;
  w.paths.delete(div);
  const sea = portSeaOf(w)[glasgow]!;
  [c.x[tp!], c.y[tp!]] = [(sea % W) + 0.5, Math.floor(sea / W) + 0.5];
  c.moving[tp!] = 0;
  return { div, tp: tp! };
}

/** Whether Britain's division goes aboard within two of its invasion turns; with it, or not, the transports' sail. */
function shipped(sim: Sim): { aboard: boolean; sailed: boolean; target: number } {
  const w = sim.world;
  const { div, tp } = army(w);
  const out = { aboard: false, sailed: false, target: -1 };
  for (let h = 0; h < 2 * STAGGER * 24 && !out.aboard; h++) {
    sim.step(1, (x) => {
      const ev = x.out.events;
      for (let i = 0; i < ev.length; i += 6) if (ev[i + 1] === EventKind.FormationEmbarked && ev[i + 2] === div) out.aboard = true;
      quiet(x);
    });
    if (w.formations.cols.moving[tp] === 1) out.sailed = true;
  }
  out.target = w.embarked.get(div)?.target ?? -1;
  return out;
}

describe('an ally\'s front the timeline holds is none to ship to (R253)', () => {
  it('its army goes to an ally\'s front that no hold stands on, and to one front of the two held from their war\'s first day', () => {
    for (const events of [[], [hold(true, 'GER', 'FRA', 'ENG')]]) {
      const sim = world(war('GER', 'FRA', 'ENG'), ...events);
      expect(frontOf(sim.world, ENG)).toEqual([]);
      expect(frontOf(sim.world, FRA).length).toBeGreaterThan(0);
      const s = shipped(sim);
      expect(s.aboard).toBe(true);
      // For a port of France's, on the front's land.
      const comp = navOf(sim.world).grid.component;
      expect(comp[s.target]).toBe(comp[frontOf(sim.world, FRA)[0]!]);
    }
  });

  it('not to one frozen', () => {
    const sim = world(war('GER', 'FRA', 'ENG'), hold(false, 'GER', 'FRA', 'ENG'));
    expect(sim.world.frozenFront(FRA, GER)).toBe(true);
    expect(shipped(sim)).toEqual({ aboard: false, sailed: false, target: -1 });
  });

  it('not to one held from its war\'s first day, its own with that foe not held', () => {
    const sim = world(war('GER', 'FRA', 'ENG'), hold(true, 'GER', 'FRA'));
    expect([sim.world.holds(FRA, GER), sim.world.frozenFront(FRA, GER), sim.world.holds(ENG, GER)]).toEqual([true, false, false]);
    expect(shipped(sim)).toEqual({ aboard: false, sailed: false, target: -1 });
  });

  it('not to an open one, its own with that foe frozen', () => {
    const sim = world(war('GER', 'FRA', 'ENG'), hold(false, 'GER', 'ENG'));
    expect([sim.world.holds(FRA, GER), sim.world.frozenFront(ENG, GER)]).toEqual([false, true]);
    expect(shipped(sim)).toEqual({ aboard: false, sailed: false, target: -1 });
  });

  it('the predicate: of a hold of the two from their war\'s first day, of two, and off the track', () => {
    const at = (...events: Event[]): boolean => world(war('GER', 'FRA', 'ENG'), ...events).world.passesBy(ENG, FRA, GER);
    expect(at()).toBe(false);
    expect(at(hold(true, 'GER', 'FRA', 'ENG'))).toBe(false);
    expect(at(hold(true, 'GER', 'FRA'), hold(true, 'GER', 'ENG'))).toBe(true);
    expect(at(hold(false, 'GER', 'FRA', 'ENG'))).toBe(true);
    const sim = world(war('GER', 'FRA', 'ENG'), hold(false, 'GER', 'FRA', 'ENG'));
    sim.world.track!.ended = true;
    expect(sim.world.passesBy(ENG, FRA, GER)).toBe(false);
  });
});

describe('a nation\'s own frozen front is none to ship to (R253)', () => {
  it('its army goes to it while it is open, and not once it is frozen', () => {
    const open = world(war('ITA', 'ENG'));
    expect(frontOf(open.world, ENG).some((k) => onFrozenFront(open.world, ENG, k))).toBe(false);
    const s = shipped(open);
    expect(s.aboard).toBe(true);
    const comp = navOf(open.world).grid.component;
    expect(comp[s.target]).toBe(comp[frontOf(open.world, ENG)[0]!]);
    const held = world(war('ITA', 'ENG'), hold(false, 'ITA', 'ENG'));
    expect(frontOf(held.world, ENG).length).toBeGreaterThan(0);
    expect(frontOf(held.world, ENG).every((k) => onFrozenFront(held.world, ENG, k))).toBe(true);
    expect(shipped(held)).toEqual({ aboard: false, sailed: false, target: -1 });
  });

  it('with a frozen front and an open one, to the open one', () => {
    // Italy's in Africa frozen, Venezuela's on Guiana's border open.
    const sim = world(war('ITA', 'ENG'), war('VEN', 'ENG'), hold(false, 'ITA', 'ENG'));
    const w = sim.world;
    const comp = navOf(w).grid.component;
    const open = frontOf(w, ENG).filter((k) => !onFrozenFront(w, ENG, k));
    expect(open.length).toBeGreaterThan(0);
    expect(open.length).toBeLessThan(frontOf(w, ENG).length);
    const s = shipped(sim);
    expect(s.aboard).toBe(true);
    expect(comp[s.target]).toBe(comp[open[0]!]);
    expect(comp[s.target]).not.toBe(comp[frontOf(w, ENG).find((k) => onFrozenFront(w, ENG, k))!]);
  });
});

describe('nor one to want transports for (R253)', () => {
  it('a nation wants them for its own open front, and not for a frozen one', () => {
    const wants = (...events: Event[]): boolean => {
      const sim = world(war('ITA', 'ENG'), ...events);
      const { tp } = army(sim.world);
      // The division is over an empty group's room.
      destroyFormation(sim.world, tp);
      return wantsFerry(sim.world, ENG, []);
    };
    expect(wants()).toBe(true);
    expect(wants(hold(false, 'ITA', 'ENG'))).toBe(false);
  });

  it('for an ally\'s open front, and not for one it passes by', () => {
    const wants = (...events: Event[]): boolean => {
      const sim = world(war('GER', 'FRA', 'ENG'), ...events);
      const { tp } = army(sim.world);
      destroyFormation(sim.world, tp);
      return wantsFerry(sim.world, ENG, []);
    };
    expect(wants()).toBe(true);
    expect(wants(hold(true, 'GER', 'FRA', 'ENG'))).toBe(true);
    expect(wants(hold(false, 'GER', 'FRA', 'ENG'))).toBe(false);
    expect(wants(hold(false, 'GER', 'ENG'))).toBe(false);
  });
});

describe('nor one to raise for (R253)', () => {
  it('for an ally\'s front it passes by a division is raised at home, not at Gibraltar', () => {
    const at = (...events: Event[]): { muster: number; home: number } => {
      const w = world(war('GER', 'FRA', 'ENG'), ...events).world;
      return { muster: cellAt(musterPoint(w, ENG)!), home: cellAt(spawnPoint(w, ENG)!) };
    };
    const gibraltar = cellOf(-5.35, 36.14);
    for (const events of [[], [hold(true, 'GER', 'FRA', 'ENG')]]) {
      const { muster } = at(...events);
      expect(Math.hypot((muster % W) - (gibraltar % W), Math.floor(muster / W) - Math.floor(gibraltar / W))).toBeLessThan(3);
    }
    for (const events of [[hold(false, 'GER', 'FRA', 'ENG')], [hold(true, 'GER', 'FRA')], [hold(false, 'GER', 'ENG')]]) {
      const { muster, home } = at(...events);
      expect(muster).toBe(home);
    }
  });

  it('for its own frozen front in a city of its own that reaches it by land, as for an open one', () => {
    const open = world(war('ITA', 'ENG')).world;
    const held = world(war('ITA', 'ENG'), hold(false, 'ITA', 'ENG')).world;
    const home = cellAt(spawnPoint(held, ENG)!);
    const at = cellAt(musterPoint(held, ENG)!);
    expect(at).not.toBe(home);
    expect(at).toBe(cellAt(musterPoint(open, ENG)!));
    expect(held.cities.ids().some((city) => held.cities.cols.cell[city] === at && held.cells.owner[at] === ENG && held.cells.controller[at] === ENG)).toBe(true);
  });

  it('Japan\'s for China on the continent: its war of 1937, frozen from the scenario\'s first day', () => {
    const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(W) });
    sim.step(30, quiet);
    const w = sim.world;
    const comp = navOf(w).grid.component;
    const front = frontOf(w, JAP);
    expect(front.length).toBeGreaterThan(0);
    expect(front.every((k) => onFrozenFront(w, JAP, k))).toBe(true);
    const at = cellAt(musterPoint(w, JAP)!);
    expect(comp[at]).toBe(comp[front[0]!]);
    expect(w.cities.ids().some((city) => w.cities.cols.cell[city] === at && w.cells.owner[at] === JAP && w.cells.controller[at] === JAP)).toBe(true);
  });

  it('with no city of its own that reaches it, at home', () => {
    const w = world(war('ITA', 'ENG'), hold(false, 'ITA', 'ENG')).world;
    const comp = navOf(w).grid.component;
    const front = frontOf(w, ENG);
    const was = cellAt(musterPoint(w, ENG)!);
    // The cities on the way to the front, the Somaliland's: lost. Others of its own stand on the land (Gibraltar, Aden).
    const left: number[] = [];
    for (let k = 0; k < 40; k++) {
      const at = cellAt(musterPoint(w, ENG)!);
      if (comp[at] !== comp[front[0]!]) break;
      w.setController(at, SUD);
    }
    w.cities.forEach((city) => {
      const k = w.cities.cols.cell[city]!;
      if (w.cells.owner[k] === ENG && w.cells.controller[k] === ENG && comp[k] === comp[front[0]!]) left.push(city);
    });
    expect(was).not.toBe(cellAt(spawnPoint(w, ENG)!));
    expect(left.length).toBeGreaterThan(0);
    expect(frontOf(w, ENG).length).toBeGreaterThan(0);
    expect(cellAt(musterPoint(w, ENG)!)).toBe(cellAt(spawnPoint(w, ENG)!));
  });

  it('nor in one that lies farther from it than home: Somaliland\'s for Tunisia', () => {
    const w = world(war('ITA', 'ENG', 'FRA'), hold(false, 'ITA', 'ENG', 'FRA')).world;
    // Britain's one front cell: a cell of Tunisia's beside Libya's, its own others in the Sudan's hands.
    for (const k of frontOf(w, ENG)) w.setController(k, SUD);
    const tunisia = [...frontierOf(w)].filter((k) => w.wars.sameSide(ENG, w.cells.controller[k]!) && w.cells.controller[k] !== SUD && beside(w, w.cells.controller[k]!, k));
    const near = cellOf(11, 33);
    const d = (k: number): number => Math.hypot((k % W) - (near % W), Math.floor(k / W) - Math.floor(near / W));
    const cell = tunisia.sort((a, b) => d(a) - d(b))[0]!;
    expect(d(cell)).toBeLessThan(15);
    w.setController(cell, ENG);
    expect(frontOf(w, ENG)).toEqual([cell]);
    expect(onFrozenFront(w, ENG, cell)).toBe(true);
    expect(cellAt(musterPoint(w, ENG)!)).toBe(cellAt(spawnPoint(w, ENG)!));
  });

  it('a front over a strait is one as well (Messina)', () => {
    const raised = (...events: Event[]): { muster: number; home: number; shore: number[] } => {
      const w = world(war('ITA', 'ENG'), ...events).world;
      for (const k of frontOf(w, ENG)) w.setController(k, SUD);
      // Sicily: Italy's land joined to its middle by land, no crossing between.
      const island = new Set([cellOf(14, 37.5)]);
      for (const k of island) for (const q of neighbours4(k, W, H, w.settings.loopingMap, [])) if (w.cells.controller[q] === ITA) island.add(q);
      expect(island.size).toBeGreaterThan(30);
      expect(island.size).toBeLessThan(200);
      for (const k of island) w.setController(k, ENG);
      // Beside no foe but over the crossing.
      const shore = [...frontierOf(w)].filter((k) => w.cells.controller[k] === ENG);
      expect(shore.length).toBeGreaterThan(0);
      expect(frontOf(w, ENG)).toEqual([]);
      return { muster: cellAt(musterPoint(w, ENG)!), home: cellAt(spawnPoint(w, ENG)!), shore: shore.filter((k) => onFrozenFront(w, ENG, k)) };
    };
    const open = raised();
    expect(open.muster).not.toBe(open.home);
    expect(open.shore).toEqual([]);
    const held = raised(hold(false, 'ITA', 'ENG'));
    expect(held.muster).toBe(held.home);
    expect(held.shore.length).toBeGreaterThan(0);
  });

  it('the nearest the capital of its fronts: an open one before a frozen one farther off, and behind one no city reaches', () => {
    // Iraq's border with Kuwait is nearer London than Somaliland; Venezuela's with Guiana farther.
    const theatre = (w: World): number => cellAt(musterPoint(w, ENG)!);
    const comp = (w: World): Int32Array | Uint16Array => navOf(w).grid.component as never;
    const near = world(war('ITA', 'ENG'), war('IRQ', 'ENG'), hold(false, 'ITA', 'ENG')).world;
    const kuwait = cellOf(47.98, 29.37);
    expect(Math.hypot((theatre(near) % W) - (kuwait % W), Math.floor(theatre(near) / W) - Math.floor(kuwait / W))).toBeLessThan(3);
    const far = world(war('ITA', 'ENG'), war('VEN', 'ENG'), hold(false, 'ITA', 'ENG')).world;
    const africa = comp(far)[frontOf(far, ENG).find((k) => onFrozenFront(far, ENG, k))!]!;
    const guiana = comp(far)[frontOf(far, ENG).find((k) => !onFrozenFront(far, ENG, k))!]!;
    expect(comp(far)[theatre(far)]).toBe(africa);
    for (let k = 0; k < 40 && comp(far)[theatre(far)] === africa; k++) far.setController(theatre(far), SUD);
    expect(comp(far)[theatre(far)]).toBe(guiana);
  });

  it('off the track as ever', () => {
    const w = world(war('GER', 'FRA', 'ENG'), hold(false, 'GER', 'FRA', 'ENG')).world;
    expect(cellAt(musterPoint(w, ENG)!)).toBe(cellAt(spawnPoint(w, ENG)!));
    w.track!.ended = true;
    expect(cellAt(musterPoint(w, ENG)!)).not.toBe(cellAt(spawnPoint(w, ENG)!));
  });
});
