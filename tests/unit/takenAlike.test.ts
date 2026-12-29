import { describe, expect, it } from 'vitest';
import { FrontStance } from '../../src/shared/commands';
import type { FormationDetail, FromWorker } from '../../src/shared/protocol';
import { BACK_CELLS } from '../../src/sim/ai/frontOrders';
import { NATIONS_1805 } from '../../src/sim/scenario1805';
import { NATIONS_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { PlayerOrderKind, type World } from '../../src/sim/world';
import { SimServer } from '../../src/worker/server';
import { loadAssets } from '../../tools/headless/assets';
import { diploBreaks, garrisonsDue } from '../helpers/diploInvariants';

// ROADMAP R539 (ADR-1433): who takes a nation takes the control of it and nothing else. Its AI goes on (ADR-759), so while the player orders
// nothing the world is the one it would be with nobody playing. Taking a nation ended every garrison's order to keep to its place, of every
// nation (`PlayerOrderKind.kept`, ADR-1411), and Britain's home army took Paris in October 1805.

const TAKEN = [
  { scenario: '1805', tag: 'FRA', other: 'HAB', nations: NATIONS_1805 },
  { scenario: '1848', tag: 'HAB', other: 'PRE', nations: NATIONS_1848 },
] as const;

const kept = (w: World): number[] => [...w.playerOrders].filter(([, o]) => o.kind === PlayerOrderKind.kept).map(([id]) => id);

describe.each(TAKEN)('$tag taken on the first day of $scenario (R539)', ({ scenario, tag, other, nations }) => {
  const id = (t: string): number => nations.findIndex((n) => n.tag === t) + 1;
  const make = (): Sim => new Sim({ scenario, seed: 7, assets: loadAssets(scenario, 'S'), options: { size: 'S' } });

  it('goes as it would with nobody playing, while the player orders nothing', () => {
    const [alone, taken] = [make(), make()];
    taken.command({ kind: 'setPlayer', nation: id(tag) });
    alone.step(24 * 40);
    taken.step(24 * 40);
    const [a, b] = [alone.world, taken.world];
    expect(b.settings.player).toBe(id(tag));
    expect(b.cells.controller).toEqual(a.cells.controller);
    expect(b.formations.count).toBe(a.formations.count);
    for (const col of ['nation', 'x', 'y', 'strength', 'moving', 'targetCell'] as const) expect(b.formations.cols[col], col).toEqual(a.formations.cols[col]);
    expect(b.nations.cols.gold).toEqual(a.nations.cols.gold);
    expect([...b.playerOrders]).toEqual([...a.playerOrders]);
  });

  it('ends the orders of the player it had, and no garrison’s', () => {
    const sim = make();
    const w = sim.world;
    const f = w.formations.cols;
    const garrisons = kept(w);
    expect(garrisons.length).toBeGreaterThan(20);
    sim.command({ kind: 'setPlayer', nation: id(tag) });
    sim.step(1);
    expect(kept(w)).toEqual(garrisons);
    // A garrison of their own goes where its player sends it: the nearest that is not in the capital, to the capital.
    const { capitalX, capitalY } = w.nations.cols;
    const [x, y] = [capitalX[id(tag)]!, capitalY[id(tag)]!];
    const away = (i: number): number => Math.hypot(f.x[i]! - x, f.y[i]! - y);
    const own = garrisons.filter((i) => f.nation[i] === id(tag) && away(i) > 3).sort((a, b) => away(a) - away(b))[0]!;
    sim.command({ kind: 'moveFormation', id: own, x, y, nation: id(tag) });
    sim.step(1);
    expect(w.playerOrders.get(own)?.kind).toBe(PlayerOrderKind.march);
    sim.command({ kind: 'setPlayer', nation: id(other) });
    sim.step(1);
    expect(w.playerOrders.has(own)).toBe(false);
    expect(kept(w)).toEqual(garrisons.filter((i) => i !== own));
  });

  it('says on the card of a garrison of the player’s, and on no other, until when it stays', () => {
    const replies: FromWorker[] = [];
    const server = new SimServer((m) => replies.push(m));
    server.handle({ type: 'init', reqId: 1, init: { scenario, seed: 7, assets: loadAssets(scenario, 'S'), options: { size: 'S' } } }, 0);
    const w = server.sim!.world;
    const { nation } = w.formations.cols;
    const card = (i: number): FormationDetail => {
      const reqId = 100 + replies.length;
      server.handle({ type: 'formation', reqId, id: i }, 0);
      const r = replies.find((m) => m.type === 'reply' && m.reqId === reqId);
      if (r?.type !== 'reply' || !r.bytes) throw new Error('no card');
      return JSON.parse(new TextDecoder().decode(r.bytes)) as FormationDetail;
    };
    const own = kept(w).find((i) => nation[i] === id(tag))!;
    const others = kept(w).find((i) => nation[i] === id(other))!;
    const free = w.formations.ids().find((i) => nation[i] === id(tag) && !w.playerOrders.has(i))!;
    expect(card(own).garrison, 'nobody plays').toBeUndefined();
    server.handle({ type: 'cmd', cmd: { kind: 'setPlayer', nation: id(tag) } }, 0);
    server.handle({ type: 'step', reqId: 2, n: 1 }, 0);
    const { until } = w.playerOrders.get(own)!;
    expect(until).toBeGreaterThan(24 * 100);
    expect(card(own).garrison).toBe(until);
    for (const i of [others, free]) expect(card(i).garrison).toBeUndefined();
  });
});

// What the garrisons are for once the user acts: a war of their making finds them ready, and so does an order to a front beside them.
describe('the garrisons in a war of the user’s making (R539)', () => {
  const of = (nations: readonly { tag: string }[]) => (t: string): number => nations.findIndex((n) => n.tag === t) + 1;
  const start = (scenario: '1805' | '1848', diplomacy?: 'random'): Sim =>
    new Sim({ scenario, seed: 7, assets: loadAssets(scenario, 'S'), options: { size: 'S', ...(diplomacy ? { diplomacy } : {}) } });
  const keptOf = (w: World, n: number): number[] => kept(w).filter((i) => w.formations.cols.nation[i] === n);
  /** The cells of the line of nation `n`'s side with `enemy`. */
  const line = (w: World, n: number, enemy: number): number[] => {
    const { controller, w: wide } = w.cells;
    const out: number[] = [];
    for (let c = 0; c < controller.length; c++) {
      if (controller[c] !== n && !w.wars.sameSide(controller[c]!, n)) continue;
      if (controller[c] === 0 || !w.wars.atWar(controller[c]!, enemy)) continue;
      if ([c - 1, c + 1, c - wide, c + wide].some((k) => controller[k] === enemy)) out.push(c);
    }
    return out;
  };
  const beside = (w: World, i: number, cells: readonly number[]): boolean => {
    const { x, y } = w.formations.cols;
    return cells.some((c) => Math.hypot((c % w.cells.w) + 0.5 - x[i]!, Math.floor(c / w.cells.w) + 0.5 - y[i]!) <= w.atSize(BACK_CELLS));
  };

  it('Prussia, at peace in 1805, has its whole army against France, and France its guard of the coast', () => {
    const id = of(NATIONS_1805);
    const sim = start('1805');
    const w = sim.world;
    const f = w.formations.cols;
    const [pre, fra, rue, eng] = [id('PRE'), id('FRA'), id('RUE'), id('ENG')];
    const own = w.formations.ids().filter((i) => f.nation[i] === pre && !w.isFleet(i));
    sim.command({ kind: 'setPlayer', nation: pre });
    sim.step(24 * 10);
    expect(keptOf(w, pre)).toEqual(own);
    const was = new Map([fra, rue, eng].map((n) => [n, keptOf(w, n)]));
    sim.command({ kind: 'declareWar', attacker: pre, defender: fra });
    sim.step(1);
    expect(w.wars.between(pre, fra)?.war.byHand).toBe(true);
    expect(keptOf(w, pre)).toEqual([]);
    // At war with Britain and Austria already: those of France that are not beside the new front keep their posts.
    const front = line(w, fra, pre);
    expect(keptOf(w, fra)).toEqual(was.get(fra)!.filter((i) => !beside(w, i, front)));
    expect(keptOf(w, fra).length).toBeGreaterThan(5);
    for (const n of [rue, eng]) expect(keptOf(w, n)).toEqual(was.get(n));
    // The checker's rule, and what it says of a garrison left at its post.
    expect(garrisonsDue(w).size).toBe(0);
    w.playerOrders.set(own[0]!, { kind: PlayerOrderKind.kept, until: 1e6, through: false });
    expect([...garrisonsDue(w).values()][0]).toMatch(/^kept: .* has no other$/);
    w.playerOrders.delete(own[0]!);
    const at = new Map(own.map((i) => [i, [f.x[i]!, f.y[i]!]]));
    const marched = new Set<number>();
    for (let d = 0; d < 40; d++) {
      sim.step(24);
      for (const [i, [x, y]] of at) if (w.formations.has(i) && Math.hypot(f.x[i]! - x!, f.y[i]! - y!) > 2) marched.add(i);
    }
    expect(marched.size).toBeGreaterThan(own.length * 0.7);
  });

  it('God Mode’s war with nobody playing calls up both, a refused one nobody, and the wars of the start keep theirs', () => {
    const id = of(NATIONS_1848);
    const sim = start('1848');
    const w = sim.world;
    const [pre, fra, rue] = [id('PRE'), id('FRA'), id('RUE')];
    const was = [pre, fra, rue].map((n) => keptOf(w, n).length);
    expect(Math.min(...was)).toBeGreaterThan(3);
    sim.command({ kind: 'forceWar', attacker: fra, defender: fra });
    sim.step(24);
    expect([pre, fra, rue].map((n) => keptOf(w, n).length)).toEqual(was);
    sim.command({ kind: 'forceWar', attacker: pre, defender: fra });
    sim.step(1);
    expect(keptOf(w, pre)).toEqual([]);
    expect(keptOf(w, fra)).toEqual([]);
    expect(keptOf(w, rue).length).toBe(was[2]);
    // It goes with the game that is kept.
    const again = start('1848');
    again.load(sim.save());
    expect(again.world.wars.between(pre, fra)?.war.byHand).toBe(true);
  });

  it('those of a nation at war already come as the front comes to them', () => {
    const id = of(NATIONS_1805);
    const sim = start('1805');
    const w = sim.world;
    const [pre, rue] = [id('PRE'), id('RUE')];
    const { x, y } = w.formations.cols;
    sim.command({ kind: 'forceWar', attacker: pre, defender: rue });
    sim.step(1);
    const far = keptOf(w, rue);
    expect(far.length).toBeGreaterThan(5);
    expect(far.filter((g) => beside(w, g, line(w, rue, pre)))).toEqual([]);
    // Ground beside one of them is the enemy's, a reach of the front away from every other: it is called up at the next day's first hour.
    const reach = w.atSize(BACK_CELLS);
    const next = far.find((g) => far.every((o) => o === g || Math.hypot(x[o]! - x[g]!, y[o]! - y[g]!) > reach + 6) && w.cells.controller[Math.floor(y[g]!) * w.cells.w + Math.floor(x[g]!) + 3] === rue)!;
    expect(next).toBeDefined();
    sim.command({ kind: 'paintControl', nation: pre, x: x[next]! + 3, y: y[next]!, r: 1 });
    sim.step(1);
    expect(keptOf(w, rue)).toEqual(far);
    sim.step(24);
    expect(keptOf(w, rue)).toEqual(far.filter((g) => g !== next));
  });

  // Two runs that broke `kept` on day 45 and day 31 with the fronts asked once and not each day.
  it.each([[1, 'RUE'], [2, 'HAB']] as const)('the rules of war and peace hold in one: seed %i, Prussia on %s from the fifteenth day of 1805', (seed, defender) => {
    expect(diploBreaks({ seed, diplomacy: 'scenario', world: '1805', size: 'S', days: 60, probeDays: [], perKind: 0, hand: { attacker: 'PRE', defender, day: 15 } })).toEqual([]);
  }, 120_000);

  it('an order to a front is to the garrisons beside it, and to no other', () => {
    const id = of(NATIONS_1805);
    const sim = start('1805');
    const w = sim.world;
    const [ott, srb, rue] = [id('OTT'), id('SRB'), id('RUE')];
    sim.command({ kind: 'setPlayer', nation: ott });
    sim.step(1);
    const was = keptOf(w, ott);
    const others = keptOf(w, rue);
    const front = line(w, ott, srb);
    const near = was.filter((i) => beside(w, i, front));
    expect(near.length).toBeGreaterThan(0);
    expect(near.length).toBeLessThan(was.length);
    sim.command({ kind: 'setFrontOrder', nation: ott, target: srb, stance: FrontStance.auto });
    sim.step(1);
    expect(keptOf(w, ott)).toEqual(was);
    sim.command({ kind: 'setFrontOrder', nation: ott, target: srb, stance: FrontStance.attack });
    sim.step(1);
    expect(keptOf(w, ott)).toEqual(was.filter((i) => !near.includes(i)));
    expect(keptOf(w, rue)).toEqual(others);
  });

  it('the wars a new game draws for itself are fought with the whole army too', () => {
    const drawn = start('1805', 'random').world;
    expect(drawn.wars.list.length).toBeGreaterThan(0);
    for (const war of drawn.wars.list) {
      expect(war.byHand).toBe(true);
      const alone = war.sides.flat().filter((n) => drawn.wars.list.filter((o) => o.sides.flat().includes(n)).length === 1);
      for (const n of alone) expect(keptOf(drawn, n)).toEqual([]);
    }
    expect(kept(drawn).length).toBeGreaterThan(0);
  });
});
