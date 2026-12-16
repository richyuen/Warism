/**
 * A battle fought in the diorama comes back to the world (ADR-1281): the command `battleResult`
 * (`src/sim/battleResult.ts`), on a world at war from the checkpoints.
 */
import { describe, expect, it } from 'vitest';
import { thinkSide } from '../../src/app/diorama/ai';
import { concede, newBattle, resultOf, stepBattle, type Battle } from '../../src/app/diorama/battle';
import { planOf } from '../../src/app/diorama/handover';
import { landOf } from '../../src/app/diorama/maps';
import { BATTLE_GROUP } from '../../src/app/diorama/rules';
import { fieldOf } from '../../src/app/diorama/spec';
import { Refusal, finiteCommand, inRange, type BattleResultCommand } from '../../src/shared/commands';
import { leftBySide, resultCommand, withoutLate, type GameBattle } from '../../src/shared/gameBattle';
import { SIZE_1938, TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { foughtInHour, gameBattleOf, gameBattles, handedBattle, leftToGame } from '../../src/sim/systems/gameBattle';
import { TEXT } from '../../src/app/diorama/strings';
import { RETREAT_HOURS } from '../../src/sim/systems/retreat';
import { applyCommand } from '../../src/sim/tick';
import { battleTables, SimServer } from '../../src/worker/server';
import { at1938 } from '../helpers/checkpoint';
import { assets1938 } from '../helpers/earth';

const tagOf = (n: number): string => TAGS_1938[n - 1] ?? `N${n}`;
const names = { tagOf, templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 };

function fieldBattle(g: GameBattle): Battle {
  const plan = planOf(g);
  const field = fieldOf(plan.spec);
  return newBattle(landOf(field.map, plan.seed), plan.tags as [string, string], BATTLE_GROUP, plan.seed, {
    forces: plan.forces, air: plan.air, weather: 'clear', ...(field.battle === 'meeting' ? {} : { defender: field.battle === 'defend' ? 0 : 1 }),
  });
}

describe('a battle fought in the diorama comes back to the world (ADR-1281)', () => {
  const sim = at1938(99, 4320);
  const world = sim.world;
  const c = world.formations.cols;
  const asked = gameBattles(world).map((b) => b.formation);
  const battleOf = (formation: number): GameBattle => withoutLate(gameBattleOf(world, formation, names)!);
  /** The world's hash with the hour's marks of battle `g`'s fighters taken off, as its result taken leaves them (R364). */
  const hashFought = (g: GameBattle): number => {
    const kept = world.battleLosses;
    const ids = new Set(g.sides.flatMap((s) => s.formations.map((f) => f.id)));
    world.battleLosses = kept.filter((_, i) => !ids.has(kept[i - (i % 3)]!));
    const h = sim.hash();
    world.battleLosses = kept;
    return h;
  };
  const strengths = (g: GameBattle): number[] => g.sides.flatMap((s) => [...s.formations, ...s.wings].map((f) => c.strength[f.id]!));

  it('given up at once it changes no strength: every element comes back as it went; the side that gave up falls back', () => {
    // The hour's second battle: its beaten are in no battle after it (ROADMAP R347), and the first is fought below.
    const formation = asked[1]!;
    const g = battleOf(formation);
    const b = fieldBattle(g);
    concede(b, 0);
    stepBattle(b, 1);
    const result = resultOf(b)!;
    expect(result.winner).toBe(1);
    const cmd = resultCommand(g, formation, result);
    expect(finiteCommand(cmd) && inRange(cmd, world.cells.w, world.cells.h)).toBe(true);
    const before = strengths(g);
    expect(applyCommand(world, cmd)).toBe(Refusal.None);
    expect(strengths(g)).toEqual(before);
    for (const f of g.sides[1].formations) expect(c.retreat[f.id]).toBe(0);
    // The same hour again: whoever of the side that gave up is on the retreat is handed over in no battle.
    for (const f of g.sides[0].formations) if (c.retreat[f.id]! > 0) expect(gameBattleOf(world, f.id, names)).toBeNull();
    for (const f of g.sides[1].formations) {
      const again = gameBattleOf(world, f.id, names);
      if (again) expect(again.sides.flatMap((s) => s.formations).some((x) => c.retreat[x.id]! > 0)).toBe(false);
    }
  });

  it('refused, and nothing changed: at another tick, of a formation in no battle, naming one that is not in it', () => {
    const formation = asked[asked.length - 1]!;
    const g = battleOf(formation);
    const good: BattleResultCommand = { kind: 'battleResult', id: formation, tick: world.tick, formations: g.sides[0].formations.map((f) => ({ id: f.id, left: [], org: f.org, retreats: false })), wings: [] };
    const before = sim.hash();
    expect(applyCommand(world, { ...good, tick: world.tick - 1 })).toBe(Refusal.NoSuch);
    let idle = 0;
    world.formations.forEach((f) => {
      if (idle === 0 && c.engaged[f] !== 1 && !world.offLand(f)) idle = f;
    });
    expect(applyCommand(world, { ...good, id: idle })).toBe(Refusal.NoSuch);
    expect(applyCommand(world, { ...good, formations: [...good.formations, { id: idle, left: [{ unit: 0, strength: 0 }], org: 0, retreats: true }] })).toBe(Refusal.NoSuch);
    expect(applyCommand(world, { ...good, wings: [{ id: idle, unit: 0, aircraft: 0 }] })).toBe(Refusal.NoSuch);
    expect(inRange({ ...good, formations: [...good.formations, good.formations[0]!] }, world.cells.w, world.cells.h)).toBe(false);
    expect(inRange({ ...good, formations: [{ ...good.formations[0]!, org: 2 }] }, world.cells.w, world.cells.h)).toBe(false);
    expect(sim.hash()).toBe(before);
    // Named with nothing lost and its org as it is: carried out, and nothing changed but the battle's being fought (R364).
    const fought = hashFought(g);
    expect(fought).not.toBe(before);
    expect(applyCommand(world, good)).toBe(Refusal.None);
    expect(sim.hash()).toBe(fought);
  });

  it('strength only goes down: a result that gives more than is there leaves what is there', () => {
    // A battle of its own: the one above is fought for this hour (R364).
    const formation = asked[2]!;
    const g = battleOf(formation);
    const before = hashFought(g);
    const more: BattleResultCommand = { kind: 'battleResult', id: formation, tick: world.tick, formations: g.sides[0].formations.map((f) => ({ id: f.id, left: f.elements.map((e) => ({ unit: g.units[e.unit]!, strength: e.strength * 3 })), org: 1, retreats: false })), wings: [] };
    expect(applyCommand(world, more)).toBe(Refusal.None);
    expect(sim.hash()).toBe(before);
  });

  it('fought to its end: each formation has what the diorama left it, by unit; the beaten are on the retreat or gone; the world steps on', () => {
    const formation = asked[0]!;
    const g = battleOf(formation);
    const b = fieldBattle(g);
    let result = resultOf(b);
    for (let h = 0; h < 1200 && !result?.final; h++) {
      thinkSide(b, 0);
      thinkSide(b, 1);
      stepBattle(b, 1);
      result = resultOf(b);
    }
    expect(result?.final).toBe(true);
    const cmd = resultCommand(g, formation, result!);
    const casualties = [...world.nations.cols.casualties];
    expect(applyCommand(world, cmd)).toBe(Refusal.None);
    let lost = 0;
    for (const f of cmd.formations) {
      const left = f.left.reduce((n, u) => n + u.strength, 0);
      if (left === 0) {
        expect(world.formations.has(f.id), `${f.id} with nothing left is gone`).toBe(false);
        lost++;
        continue;
      }
      const now = gameBattleOf(world, f.id, names)?.sides.flatMap((s) => s.formations).find((x) => x.id === f.id);
      // Out of the fight (on the retreat) it is in no battle: read from the world's own figures then.
      if (now) expect(now.elements.map((e) => ({ unit: g.units[e.unit]!, strength: e.strength })), `${f.id}`).toEqual(f.left.filter((u) => u.strength > 0));
      expect(c.org[f.id]).toBeLessThanOrEqual(f.org + 1e-6);
      if (f.retreats) expect([0, RETREAT_HOURS]).toContain(c.retreat[f.id]);
    }
    const beaten = cmd.formations.filter((f) => f.retreats && world.formations.has(f.id));
    if (beaten.length > 0) expect(beaten.some((f) => c.retreat[f.id] === RETREAT_HOURS), 'one of the beaten has ground to fall back to').toBe(true);
    expect(result!.formations.some((f) => f.lost > 0) || lost > 0).toBe(true);
    // The same hour again (ROADMAP R347, critic run 97): one on the retreat is in no battle, its own or another's,
    // so the men who have just fallen back are not handed over to be fought again with the clock stopped.
    const falling = beaten.filter((f) => c.retreat[f.id]! > 0).map((f) => f.id);
    expect(falling.length).toBeGreaterThan(0);
    for (const f of falling) expect(gameBattleOf(world, f, names), `${f} on the retreat`).toBeNull();
    for (const f of cmd.formations) {
      const again = world.formations.has(f.id) ? gameBattleOf(world, f.id, names) : null;
      if (again) expect(again.sides.flatMap((s) => s.formations.map((x) => x.id)).filter((x) => falling.includes(x)), `the battle of ${f.id}`).toEqual([]);
    }
    expect(world.nations.cols.casualties.some((v, i) => v > casualties[i]!)).toBe(true);
    // The world goes on from it.
    sim.step(48);
    expect(world.tick).toBe(4320 + 48);
  });
});

// ROADMAP R366 (ADR-1298, the user's decision): "Fight this battle" only where the game is fighting. A battle is handed
// to the diorama, and its result taken, only where one of its formations lost men in the hour just played; the mark
// stands while the game is paused after that hour, and through a save.
describe('only a battle the game\'s hour fought is handed over (R366)', () => {
  const sim = at1938(99, 4320);
  const at = new Sim({ scenario: '1938', seed: 99, assets: assets1938(SIZE_1938.w) });
  at.load(sim.save());
  const world = at.world;
  const asked = gameBattles(world).map((b) => b.formation);

  it('with the hour\'s losses each battle is handed over, after a save and a load too', () => {
    expect(asked.length).toBeGreaterThan(0);
    for (const f of asked) {
      const g = gameBattleOf(world, f, names)!;
      expect(foughtInHour(world, g), `battle of ${f}`).toBe(true);
      expect(handedBattle(world, f, names)).not.toBeNull();
    }
  });

  it('formations in contact that lost nothing in the hour are no battle to hand over, and no result of it is taken', () => {
    const f = asked[0]!;
    const g = withoutLate(gameBattleOf(world, f, names)!);
    const ids = new Set(g.sides.flatMap((s) => s.formations.map((x) => x.id)));
    const kept = world.battleLosses.slice();
    const l: number[] = [];
    for (let i = 0; i < kept.length; i += 3) if (!ids.has(kept[i]!)) l.push(kept[i]!, kept[i + 1]!, kept[i + 2]!);
    world.battleLosses = l;
    try {
      expect(gameBattleOf(world, f, names)).not.toBeNull();
      expect(handedBattle(world, f, names)).toBeNull();
      const b = fieldBattle(g);
      concede(b, 0);
      stepBattle(b, 1);
      const before = world.formations.cols.strength.slice();
      expect(applyCommand(world, resultCommand(g, f, resultOf(b)!))).toBe(Refusal.NoSuch);
      expect(world.formations.cols.strength).toEqual(before);
    } finally {
      world.battleLosses = kept;
    }
  });

  it('fought by hand, the battle is handed over no more that hour, after a save and a load too', () => {
    const f = asked[asked.length - 1]!;
    const g = withoutLate(gameBattleOf(world, f, names)!);
    // A result in which nobody falls back: the battle stands, and only its being fought keeps it from the diorama.
    const cmd: BattleResultCommand = { kind: 'battleResult', id: f, tick: world.tick, formations: g.sides[0].formations.map((x) => ({ id: x.id, left: x.elements.map((e) => ({ unit: g.units[e.unit]!, strength: e.strength })), org: x.org, retreats: false })), wings: [] };
    expect(applyCommand(world, cmd)).toBe(Refusal.None);
    expect(gameBattleOf(world, f, names)).not.toBeNull();
    const again = new Sim({ scenario: '1938', seed: 99, assets: assets1938(SIZE_1938.w) });
    again.load(at.save());
    for (const w of [world, again.world]) {
      expect(foughtInHour(w, g), 'its fighters\' marks of the hour').toBe(false);
      for (const side of g.sides) for (const x of side.formations) if (w.formations.has(x.id)) expect(handedBattle(w, x.id, names), `formation ${x.id}`).toBeNull();
      expect(applyCommand(w, cmd)).toBe(Refusal.NoSuch);
    }
    // The panel after a reload (R364): the worker's own mark of the hour is gone with the page, and no formation of the
    // world is offered a fight the worker would not hand over: none of this battle's.
    const server = new SimServer(() => {});
    server.sim = again;
    let offered = 0;
    again.world.formations.forEach((id) => {
      if (again.world.isFleet(id)) return;
      const info = server['formationInfo'](id);
      if (!info?.byHand) return;
      offered++;
      expect(handedBattle(again.world, id, names), `formation ${id}`).not.toBeNull();
    });
    for (const side of g.sides) for (const x of side.formations) if (again.world.formations.has(x.id)) expect(server['formationInfo'](x.id)?.byHand ?? false, `formation ${x.id}`).toBe(false);
    expect(offered).toBeGreaterThan(0);
  });
});

// ROADMAP R352 (R97-N4): one division read three totals on the diorama's end card (the field's men, the division's,
// and the game's element strengths with a gun or a tank one each), and "over 1 days". The card's lines count the same
// men, those of the formations that fought.
describe('the end card counts the same men on every line (R352)', () => {
  const sim = at1938(99, 4320);
  const world = sim.world;
  const f = gameBattles(world)[0]!.formation;
  const g = withoutLate(gameBattleOf(world, f, names)!);

  it('the game\'s reckoning of the battle left to it counts the men the diorama gives each formation', () => {
    const copy = new Sim({ scenario: '1938', seed: 99, assets: assets1938(SIZE_1938.w) });
    copy.load(sim.save());
    const left = leftToGame(copy.world, () => copy.step(1), f)!;
    const b = fieldBattle(g);
    concede(b, 0);
    stepBattle(b, 1);
    const fought = resultOf(b)!;
    const bySide = leftBySide(g, left);
    for (const side of [0, 1] as const) {
      const fs = fought.formations.filter((x) => x.side === side);
      const men = fs.reduce((n, x) => n + x.men, 0);
      for (const x of fs) expect(Math.round(left.menBefore![x.id]!), `formation ${x.id}`).toBe(x.men);
      expect(Math.round(bySide.sides[side]!.menBefore!)).toBe(men);
      expect(bySide.sides[side]!.menLeft!).toBeLessThanOrEqual(bySide.sides[side]!.menBefore!);
    }
  });

  it('a single day reads "1 day"', () => {
    expect(TEXT.leftToGame('Japan', 1, 2, 'China', 3, 4, 1, true)).toContain('over 1 day');
    expect(TEXT.leftToGame('Japan', 1, 2, 'China', 3, 4, 1, true)).not.toContain('1 days');
    expect(TEXT.leftToGame('Japan', 1, 2, 'China', 3, 4, 1, false)).toContain('in 1 day and still fighting');
    expect(TEXT.leftToGame('Japan', 1, 2, 'China', 3, 4, 3, true)).toContain('over 3 days');
  });
});

describe('a battle is named by the world\'s own tables, or not handed over (R356)', () => {
  it('the 1938 tables are the random world\'s and the replay\'s; the toy world has none', () => {
    const random = new Sim({ scenario: 'random', seed: 7, assets: assets1938(SIZE_1938.w), options: { nations: 60 } });
    expect(battleTables(random.world)).toEqual({ templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 });
    expect(battleTables(new Sim({ scenario: 'toy', seed: 7 }).world)).toBeNull();
  });

  it('where the world\'s tables are others, no formation is offered a fight', () => {
    const at = new Sim({ scenario: '1938', seed: 99, assets: assets1938(SIZE_1938.w) });
    at.load(at1938(99, 4320).save());
    const server = new SimServer(() => {});
    server.sim = at;
    const offered = (): number => {
      let n = 0;
      at.world.formations.forEach((id) => {
        if (!at.world.isFleet(id) && server['formationInfo'](id)?.byHand) n++;
      });
      return n;
    };
    expect(offered(), 'with the 1938 tables').toBeGreaterThan(0);
    at.world.rules = { ...at.world.rules!, units: [...at.world.rules!.units] };
    expect(battleTables(at.world)).toBeNull();
    expect(offered(), 'with tables of its own').toBe(0);
  });
});
