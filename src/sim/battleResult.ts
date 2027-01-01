/**
 * The result of a battle fought by hand in the battle diorama, taken back by the world (ADR-1281). The diorama is
 * given a battle as data (`gameBattleOf`); it gives back, by formation, what each has left by unit, its org and
 * whether it falls back, and what each wing has left. Here that becomes state, by the paths the game's own battle
 * takes: strength off the elements and the formation settled (an element at none is gone, a formation with none
 * left is destroyed, its men are its nation's casualties), org no higher than it was, the beaten ordered from the
 * enemy as `retreatSystem` orders them.
 *
 * What comes from the page is not trusted. The result is of the battle as it stood at one tick: at another tick
 * it is refused, and so is one that names a formation or a wing that is not in that battle as the world has it
 * now (worked out again from `cmd.id`, the formation asked of). Strength only goes down: what a result gives over
 * what is there is what is there. A unit the result does not name is untouched (the diorama fights what it has a
 * ball for). No new state: the columns the game's battle writes.
 *
 * No hour of the game passes: the battle of the diorama's hours is over in the game's one.
 *
 * In a world with battles of a time of its own (`World.warfare`, ROADMAP R560) the battle has an end that an army goes home from: with one of them
 * fought by hand the beaten go back as one, with what that does in the war and in the news (`decidedByHand`); a skirmish's fall back each by itself,
 * and one with no ground to go back to stands.
 */
import type { BattleResultCommand } from '../shared/commands';
import { Refusal } from '../shared/commands';
import { handedBattle, NO_NAMES } from './systems/gameBattle';
import { elementIndex, settleFormation } from './systems/elements';
import { decidedByHand } from './systems/fieldBattles';
import { breakOff, standFast } from './systems/retreat';
import type { World } from './world';

/** Leaves `left` of the formation's elements of `unit`, the loss off each by its share, the rest off the first that have any. */
function leave(world: World, fid: number, unit: number, left: number): void {
  const ec = world.elements.cols;
  const of = (elementIndex(world).get(fid) ?? []).filter((e) => ec.unit[e] === unit && ec.strength[e]! > 0);
  let total = 0;
  for (const e of of) total += ec.strength[e]!;
  let loss = total - Math.min(total, Math.max(0, Math.floor(left)));
  if (loss <= 0) return;
  const share = loss / total;
  for (const e of of) {
    const take = Math.min(loss, Math.floor(ec.strength[e]! * share));
    ec.strength[e] = ec.strength[e]! - take;
    loss -= take;
  }
  for (const e of of) {
    if (loss === 0) break;
    const take = Math.min(loss, ec.strength[e]!);
    ec.strength[e] = ec.strength[e]! - take;
    loss -= take;
  }
  for (const e of of) if (ec.strength[e] === 0) ec.wound[e] = 0;
}

export function battleResult(world: World, cmd: BattleResultCommand): Refusal {
  if (cmd.tick !== world.tick) return Refusal.NoSuch;
  // Only a battle the game's hour fought is handed over, and so taken back (R366).
  const battle = handedBattle(world, cmd.id, NO_NAMES);
  if (!battle) return Refusal.NoSuch;
  // In the fight now: one on the march to it has not fought in the game's hour.
  const fighting = new Set<number>();
  const flying = new Set<number>();
  for (const side of battle.sides) {
    for (const f of side.formations) if (f.arrives === undefined) fighting.add(f.id);
    for (const w of side.wings) flying.add(w.id);
  }
  if (cmd.formations.some((f) => !fighting.has(f.id)) || cmd.wings.some((w) => !flying.has(w.id))) return Refusal.NoSuch;
  const c = world.formations.cols;
  const beaten: number[] = [];
  for (const f of [...cmd.formations].sort((a, b) => a.id - b.id)) {
    for (const u of f.left) leave(world, f.id, u.unit, u.strength);
    // A hero left alive keeps what it took (ADR-1341): its wound only goes up, as strength only goes down.
    if (world.heroes.has(f.id)) {
      const ec = world.elements.cols;
      for (const u of f.left) {
        if (typeof u.wound !== 'number' || !Number.isFinite(u.wound)) continue;
        for (const e of elementIndex(world).get(f.id) ?? []) if (ec.unit[e] === u.unit && ec.strength[e]! > 0) ec.wound[e] = Math.min(0.999, Math.max(ec.wound[e]!, u.wound));
      }
    }
    settleFormation(world, f.id);
    if (!world.formations.has(f.id)) continue;
    c.org[f.id] = Math.min(c.org[f.id]!, Math.max(0, f.org));
    if (!f.retreats || c.retreat[f.id] !== 0) continue;
    if (world.warfare) beaten.push(f.id);
    else breakOff(world, f.id);
  }
  if (beaten.length > 0 && !decidedByHand(world, [...fighting], beaten)) for (const id of beaten) if (!breakOff(world, id)) standFast(world, id);
  for (const w of [...cmd.wings].sort((a, b) => a.id - b.id || a.unit - b.unit)) {
    if (!world.formations.has(w.id)) continue;
    leave(world, w.id, w.unit, w.aircraft);
    settleFormation(world, w.id);
  }
  // Fought by hand, the battle is fought for this hour (R364's lead, R347): its fighters' marks of the hour's losses go,
  // so it is handed over no more until the game fights it again, after a save and a load too.
  const l = world.battleLosses;
  let kept = 0;
  for (let i = 0; i < l.length; i += 3) {
    if (fighting.has(l[i]!)) continue;
    l[kept++] = l[i]!;
    l[kept++] = l[i + 1]!;
    l[kept++] = l[i + 2]!;
  }
  l.length = kept;
  return Refusal.None;
}
