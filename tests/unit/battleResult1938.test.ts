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
import { resultCommand, withoutLate, type GameBattle } from '../../src/shared/gameBattle';
import { TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { gameBattleOf, gameBattles } from '../../src/sim/systems/gameBattle';
import { RETREAT_HOURS } from '../../src/sim/systems/retreat';
import { applyCommand } from '../../src/sim/tick';
import { at1938 } from '../helpers/checkpoint';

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
    // Named with nothing lost and its org as it is: carried out, and nothing changed.
    expect(applyCommand(world, good)).toBe(Refusal.None);
    expect(sim.hash()).toBe(before);
  });

  it('strength only goes down: a result that gives more than is there leaves what is there', () => {
    const formation = asked[asked.length - 1]!;
    const g = battleOf(formation);
    const before = sim.hash();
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
