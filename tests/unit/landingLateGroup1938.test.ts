import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { transportRoom } from '../../src/sim/systems/amphibious';
import { destroyFormation } from '../../src/sim/systems/elements';
import { bindDivision, LandingState, landingSystem, READY_WAIT_HOURS, type Landing } from '../../src/sim/systems/landings';
import { orderSail, sailHoursFrom, sailHoursLeft } from '../../src/sim/systems/sail';
import { PlayerOrderKind, portSeaOf, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R570 (ADR-1468): a landing that gathers lets a transport group go that would be at its port only after it may
// wait, where it does without it. The fuzz's seed 29043: one division was clicked alone and its transports called from the
// Caribbean, sixteen days off; three more came to its landing with a group of their own, and all four stood at Brighton for
// the first. Such landings are made by hand here: Britain's divisions at Portsmouth (two of them fill a group), for Belfast,
// 58 hours away, or Bermuda, 377; its groups there, or under way from a port of its own.

const { w: W } = SIZE_1938;
const ENG = NATIONS_1938.findIndex((n) => n.tag === 'ENG') + 1;

describe('a landing and the transports that would come too late (ROADMAP R570)', () => {
  let s: Sim;
  let w: World;
  let start: Uint8Array;
  const divisions: number[] = [];
  const groups: number[] = [];
  const port = (name: string): number => w.ports.findIndex((p, i) => p.name === name && portSeaOf(w)[i]! >= 0);
  const middle = (cell: number): [number, number] => [(cell % W) + 0.5, Math.floor(cell / W) + 0.5];

  beforeAll(() => {
    s = new Sim({ scenario: '1938', seed: 4603, assets: assets1938(W) });
    w = s.world;
    s.command({ kind: 'setSetting', key: 'aiEnabled', value: false });
    s.step(1);
    const c = w.formations.cols;
    w.formations.forEach((f) => {
      if (c.nation[f] !== ENG) return;
      if (w.isFleet(f) && transportRoom(w, f) > 0) groups.push(f);
      else if (!w.isFleet(f) && !w.isWing(f) && c.strength[f]! > 10_000) divisions.push(f);
    });
    start = s.save();
  }, 120_000);

  beforeEach(() => s.load(start));

  /**
   * `men` divisions at Portsmouth, bound for `to`, with a group from each port of `from`, all that Britain has; the landing may
   * wait `wait` hours yet and be ashore in its time. Its first hour done, and the groups it has: their places in `from`.
   */
  function landing(men: number, from: string[], to: string, wait: number, stage: (l: Landing) => void = () => {}): { l: Landing; kept: () => number[] } {
    const c = w.formations.cols;
    const home = port('Portsmouth');
    const water = middle(portSeaOf(w)[home]!);
    let l: Landing | undefined;
    for (const id of divisions.slice(0, men)) {
      [c.x[id], c.y[id]] = middle(w.ports[home]!.cell);
      c.moving[id] = 0;
      l = bindDivision(w, id, w.ports[port(to)]!.cell, { ...(l ? { join: l } : {}), port: home, fleet: 0 });
    }
    for (const o of groups.slice(from.length)) destroyFormation(w, o);
    from.forEach((name, i) => {
      const o = groups[i]!;
      [c.x[o], c.y[o]] = middle(portSeaOf(w)[port(name)]!);
      c.moving[o] = 0;
      if (name !== 'Portsmouth') expect(orderSail(w, o, ...water), name).toBe(true);
      w.playerOrders.set(o, { kind: PlayerOrderKind.called, until: 0, through: false });
      l!.fleets.push(o);
    });
    l!.due = w.tick + wait - READY_WAIT_HOURS + sailHoursFrom(w, groups[0]!, portSeaOf(w)[home]!, ...middle(l!.water));
    stage(l!);
    landingSystem(w);
    return { l: l!, kept: () => l!.fleets.map((o) => groups.indexOf(o)) };
  }
  const ordered = (i: number): boolean => w.playerOrders.has(groups[i]!);
  /** How many of the first `men` divisions are ashore by Belfast. */
  const inBelfast = (men: number): number => {
    const c = w.formations.cols;
    const [x, y] = middle(w.ports[port('Belfast')]!.cell);
    return divisions.slice(0, men).filter((id) => !w.embarked.has(id) && Math.hypot(c.x[id]! - x, c.y[id]! - y) < 8).length;
  };

  it('the distances the cases are made of', () => {
    const [from, o] = [portSeaOf(w)[port('Portsmouth')]!, groups[0]!];
    const hours = (name: string): number => Math.round(sailHoursFrom(w, o, portSeaOf(w)[port(name)]!, ...middle(from)));
    expect(['Belfast', 'Scapa Flow', 'Gibraltar', 'Freetown', 'Bermuda', 'Georgetown'].map(hours)).toEqual([58, 96, 147, 352, 377, 447]);
    expect(groups.length).toBeGreaterThanOrEqual(3);
    expect(transportRoom(w, o)).toBeGreaterThan(2 * w.formations.cols.strength[divisions[0]!]!);
    expect(transportRoom(w, o)).toBeLessThan(3 * w.formations.cols.strength[divisions[0]!]!);
  });

  it('one fifteen days off is let go where the one at the port has room for all: they sail the same day', () => {
    const { l, kept } = landing(2, ['Portsmouth', 'Freetown'], 'Belfast', 186);
    expect(kept()).toEqual([0]);
    expect([ordered(0), ordered(1)]).toEqual([true, false]);
    s.step(12);
    expect(l.state).toBe(LandingState.sailing);
    s.step(84);
    expect(inBelfast(2)).toBe(2);
  });

  it('with room for all, be the voyage ever so long', () => {
    expect(landing(2, ['Portsmouth', 'Freetown'], 'Bermuda', 100).kept()).toEqual([0]);
  });

  it('one that is there within its wait is waited for, and any where no hour is known', () => {
    expect(landing(2, ['Portsmouth', 'Gibraltar'], 'Belfast', 186).kept()).toEqual([0, 1]);
    s.load(start);
    const { kept } = landing(2, ['Portsmouth', 'Freetown'], 'Belfast', 186, (l) => (l.due = Infinity));
    expect(kept()).toEqual([0, 1]);
    expect(ordered(1)).toBe(true);
  });

  it('two go and two are fetched, where that is done before the late one is there', () => {
    const { kept } = landing(4, ['Portsmouth', 'Freetown'], 'Belfast', 186);
    expect(kept()).toEqual([0]);
    s.step(96);
    expect(inBelfast(4)).toBe(2);
    s.step(144);
    expect(inBelfast(4)).toBe(4);
    expect(sailHoursLeft(w, groups[1]!), 'the one from Freetown still at sea').toBeGreaterThan(96);
  });

  it('it is waited for where the other would not be back before it is there', () => {
    expect(landing(4, ['Portsmouth', 'Georgetown'], 'Bermuda', 100).kept()).toEqual([0, 1]);
  });

  it('the other still under way itself: reckoned from its coming', () => {
    expect(landing(4, ['Scapa Flow', 'Gibraltar'], 'Belfast', 120).kept()).toEqual([0, 1]);
    s.load(start);
    expect(landing(4, ['Scapa Flow', 'Freetown'], 'Belfast', 120).kept()).toEqual([0]);
  });

  it('the only one is waited for, however far', () => {
    expect(landing(2, ['Freetown'], 'Belfast', 100).kept()).toEqual([0]);
    expect(ordered(0)).toBe(true);
  });

  it('of two late ones the later goes, and the other stays if it is needed', () => {
    expect(landing(4, ['Portsmouth', 'Freetown', 'Georgetown'], 'Bermuda', 100).kept()).toEqual([0, 1]);
    s.load(start);
    expect(landing(4, ['Portsmouth', 'Georgetown', 'Freetown'], 'Bermuda', 100).kept()).toEqual([0, 2]);
    s.load(start);
    expect(landing(2, ['Portsmouth', 'Freetown', 'Georgetown'], 'Bermuda', 100).kept()).toEqual([0]);
  });

  it('one held up by a battle on its way is not let go for that, nor one at the port when the landing is late itself', () => {
    const c = w.formations.cols;
    const held = landing(2, ['Portsmouth', 'Gibraltar'], 'Belfast', 186, () => {
      c.moving[groups[1]!] = 0;
      c.engaged[groups[1]!] = 1;
    });
    expect(held.kept()).toEqual([0, 1]);
    s.load(start);
    expect(landing(1, ['Portsmouth', 'Portsmouth'], 'Belfast', -50).kept()).toEqual([0, 1]);
  });

  it('after its first voyage it keeps those called for the next from anywhere (ROADMAP R57a)', () => {
    expect(landing(4, ['Portsmouth', 'Freetown'], 'Belfast', 186, (l) => (l.sailed = true)).kept()).toEqual([0, 1]);
  });
});
