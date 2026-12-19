/**
 * God Mode's Halve (ROADMAP R429, ADR-1356; the user, 19 December 2026: "snap 50% of the people/armies out of
 * existence"): at one word, half of the world is gone.
 *
 * Half of the people of every cell, half of what every element of every formation has (the men of a division, the
 * ships of a fleet, the aircraft of a wing, a hero among them), half of every nation's men not yet called up. Of an
 * odd number the odd one goes or stays by a bit mixed from its place (a cell's index, an element's id), the hour and
 * the world's people then: no draw from the random stream, about half of the lone ships of the world go, and of those
 * left about half at the next, the same hour or a later.
 *
 * It is nobody's: no war, no grievance, no casualties counted to a nation (they fell in no battle), nothing an AI
 * answers. What it took is told in one row (`WorldHalved`).
 */
import { Refusal } from '../../shared/commands';
import { EventKind } from '../../shared/events';
import { packHalvedToll } from '../../shared/history';
import type { World } from '../world';
import { elementIndex, settleFormation } from './elements';

/** A bit of `place` and `salt` mixed, 0 or 1: integers alone, the same on every machine. */
export function oddBit(place: number, salt: number): number {
  let h = Math.imul(place ^ Math.imul(salt + 1, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h >>> 16) & 1;
}

/** What goes of `n`: its half, and of an odd number the odd one by `oddBit`. */
export function halfOf(n: number, place: number, salt: number): number {
  return Math.floor(n / 2) + ((n & 1) === 1 ? oddBit(place, salt) : 0);
}

/** God Mode's Halve: see the head of the file. Returns nothing refused. */
export function godHalve(world: World, intervene?: () => void): Refusal {
  intervene?.();
  const tick = world.tick;
  const { pop } = world.cells;
  // The hour and the people of the world before it: another at each halving.
  let salt = tick;
  for (let c = 0; c < pop.length; c++) salt = (Math.imul(salt, 31) + pop[c]!) | 0;
  let people = 0;
  for (let c = 0; c < pop.length; c++) {
    const gone = halfOf(pop[c]!, c, salt);
    pop[c] = pop[c]! - gone;
    people += gone;
  }
  const fc = world.formations.cols;
  const ec = world.elements.cols;
  const nc = world.nations.cols;
  // They fell in no battle: each nation's casualties stay as they were.
  const fallen = new Map<number, number>();
  world.nations.forEach((n) => void fallen.set(n, nc.casualties[n]!));
  const idx = elementIndex(world);
  let men = 0;
  for (const id of world.formations.ids()) {
    const before = fc.strength[id]!;
    const list = idx.get(id) ?? [];
    // A formation of no elements (the toy world's) is halved as one.
    if (list.length === 0) fc.strength[id] = before - halfOf(before, id, salt);
    else {
      for (const e of list) ec.strength[e] = ec.strength[e]! - halfOf(ec.strength[e]!, e, salt);
      settleFormation(world, id);
    }
    men += before - (world.formations.has(id) ? fc.strength[id]! : 0);
  }
  world.nations.forEach((n) => {
    nc.casualties[n] = fallen.get(n)!;
    nc.manpower[n] = nc.manpower[n]! / 2;
  });
  world.out.emit(tick, EventKind.WorldHalved, 0, packHalvedToll(men, people), NaN, NaN);
  return Refusal.None;
}
