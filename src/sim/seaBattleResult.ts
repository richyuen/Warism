/**
 * The result of a sea battle fought by hand in the battle diorama, taken back by the world (ADR-1292). The diorama
 * is given the battle as data (`gameSeaBattleOf`); it gives back, by fleet, the ships of each element afloat and
 * what the last of them has taken, and whether the fleet breaks off. Here that becomes state, by the paths the
 * game's own sea battle takes: ships off the elements and the fleet settled (one with none left is sunk), the
 * ships lost counted to its side in the battle's record, a fleet that breaks off sent home as the game sends one
 * (`fleetBreaksOff`; not one at its own port, which fights on there as in the game), and the battle's row told
 * and its record closed (`closeSeaBattle`).
 *
 * What comes from the page is not trusted. The result is of the battle as it stood at one tick: at another it is
 * refused, and so is one that names a fleet that is not in that battle, or an element that is not that fleet's.
 * Ships only go down and what one has taken only up: what a result gives over what is there is what is there.
 * An element the result does not name is untouched. No new state.
 *
 * No hour of the game passes: the battle of the diorama is over in the game's one.
 */
import type { SeaBattleResultCommand } from '../shared/commands';
import { Refusal } from '../shared/commands';
import { elementIndex, settleFormation } from './systems/elements';
import { atOwnPort, closeSeaBattle, fleetBreaksOff } from './systems/navalCombat';
import type { World } from './world';

export function seaBattleResult(world: World, cmd: SeaBattleResultCommand): Refusal {
  if (cmd.tick !== world.tick) return Refusal.NoSuch;
  if (!world.formations.has(cmd.id) || !world.isFleet(cmd.id)) return Refusal.NoSuch;
  const rec = world.seaBattles.find((r) => r.fleets.includes(cmd.id));
  if (!rec) return Refusal.NoSuch;
  const c = world.formations.cols;
  const ec = world.elements.cols;
  const index = elementIndex(world);
  if (cmd.fleets.some((f) => !rec.fleets.includes(f.id) || !world.formations.has(f.id))) return Refusal.NoSuch;
  for (const f of cmd.fleets) {
    const own = new Set(index.get(f.id) ?? []);
    if (f.ships.some((s) => !own.has(s.e))) return Refusal.NoSuch;
  }
  const nationOf = new Map(rec.fleets.filter((f) => world.formations.has(f)).map((f) => [f, c.nation[f]!]));
  for (const f of [...cmd.fleets].sort((a, b) => a.id - b.id)) {
    let lost = 0;
    for (const s of [...f.ships].sort((a, b) => a.e - b.e)) {
      const had = ec.strength[s.e]!;
      const left = Math.min(had, Math.max(0, Math.floor(s.ships)));
      lost += had - left;
      ec.strength[s.e] = left;
      ec.wound[s.e] = left === 0 ? 0 : Math.min(0.999, Math.max(ec.wound[s.e]!, s.wound));
    }
    settleFormation(world, f.id);
    if (world.wars.atWar(rec.a, nationOf.get(f.id)!)) rec.lostB += lost;
    else rec.lostA += lost;
  }
  for (const f of [...cmd.fleets].sort((a, b) => a.id - b.id)) {
    if (f.breaks && world.formations.has(f.id) && c.retreat[f.id] === 0 && !atOwnPort(world, f.id)) fleetBreaksOff(world, f.id);
  }
  closeSeaBattle(world, rec);
  return Refusal.None;
}
