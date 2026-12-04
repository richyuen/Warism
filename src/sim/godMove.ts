/**
 * God Mode's Set down (ROADMAP R289, ADR-1216): land formations put at a place at once, whatever lies between: no
 * port, no transports, no landing's coast, no way by land. What stays a rule: the place is land a march can begin on
 * (`AtSea`, as a formation placed), and not the ground of a nation foreign to the formation (`ForeignLand`: one that
 * stands there idle is sent home at the next day's start, `repatriationSystem`). A fleet and an air wing are not
 * set on land (`NotOfLand`).
 */
import { Refusal } from '../shared/commands';
import { EventKind } from '../shared/events';
import { leaveLanding } from './systems/landings';
import { foreignTo } from './systems/movement';
import { Domain, FlipCause, navOf, type World } from './world';

/**
 * Sets the land formations of `ids` down at (x, y), each off its march, its retreat, its fight, its landing and its
 * transports, and no longer held by a player's order. An enemy's cell under them is their nation's from then, or its
 * owner's where that is a living nation not at war with it, as a beachhead (PLAN 4.5b). Those it cannot move stay as
 * they were; it is refused, with why, when it can move none.
 */
export function godMove(world: World, ids: readonly number[], x: number, y: number, intervene?: () => void): Refusal {
  const { w, h } = world.cells;
  const c = world.formations.cols;
  const of = [...ids].sort((a, b) => a - b).filter((id) => world.formations.has(id));
  if (of.length === 0) return Refusal.NoSuch;
  // On land by the fine mask, as a formation placed (PLAN 2.9a); not at sea and not off the map (ADR-228).
  const [px, py] = world.standPoint(x, y);
  if (!(px >= 0 && px < w && py >= 0 && py < h)) return Refusal.AtSea;
  const cell = Math.floor(py) * w + Math.floor(px);
  if (navOf(world).grid.component[cell] === 0) return Refusal.AtSea;
  const land = of.filter((id) => (world.rules?.templates[c.template[id]!]?.domain ?? Domain.land) === Domain.land);
  if (land.length === 0) return Refusal.NotOfLand;
  const foreign = (id: number): boolean => foreignTo(world, c.nation[id]!, world.cells.controller[cell]!);
  // Refused, it changes nothing and ends nothing: the place is foreign to every one of them.
  if (land.every(foreign)) return Refusal.ForeignLand;
  // An act of God's ends the historical track before each is set down (ROADMAP R240): judged again by the world that
  // sets free, and carried out from here on whatever becomes of each, as an order is.
  intervene?.();
  for (const id of land) {
    const nation = c.nation[id]!;
    if (foreign(id)) continue;
    world.embarked.delete(id);
    world.seaBound.delete(id);
    leaveLanding(world, id);
    world.playerOrders.delete(id);
    world.farWait.delete(id);
    world.paths.delete(id);
    c.moving[id] = 0;
    c.home[id] = 0;
    c.retreat[id] = 0;
    c.engaged[id] = 0;
    c.x[id] = px;
    c.y[id] = py;
    const held = world.cells.controller[cell]!;
    if (held !== 0 && world.wars.atWar(held, nation)) {
      const o = world.cells.owner[cell]!;
      const freed = o !== 0 && o !== nation && world.nations.cols.living[o] === 1 && !world.wars.atWar(nation, o);
      world.setController(cell, freed ? o : nation, false, FlipCause.landing);
    }
    // Ashore, as a landing's or a drop's (the landing it left reads it so: its row's "landed", or "away").
    world.out.emit(world.tick, EventKind.FormationLanded, id, nation, px, py);
  }
  return Refusal.None;
}
