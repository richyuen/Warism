/**
 * Which of a snapshot's formations are on an advance (ROADMAP R96, R235, R241; ADR-1088, ADR-1162, ADR-1165): the
 * marches the view draws as bold arrows, for every viewer (`FormationFlag.advancing`), and the cell each presses on:
 * where its arrow ends.
 *
 * Asked here, of the world, since R235. Whether land an enemy holds can be taken today is the sim's to say
 * (`World.holdsLand`, the territory system's own question): a front the historical track holds is taken by no one,
 * but in the days and on the land of one of its stages. The view, which knows only who is at war, drew an advance
 * over every held front its marches' lines clipped: five German divisions at Strasbourg on 23 November 1939, each
 * under a bold arrow over the Rhine for three weeks without a step.
 *
 * By the march's route since R241 (the user, 2026-11-27: "the arrows in far zoom looked like they crossed far into
 * enemy territory, but at close zoom it looked like it was in held territory"). Until then by the line the view
 * draws, which for a march on land is straight from where it stands to its target: an arrow ran its 70 to 136 px
 * along that line at every zoom, 2 cells past the front at 1,000 m/px and 6 at 5,000 where it stayed in its own cell
 * at 60, and a march along a front that bends was an advance over land its route never entered. A march waits before
 * the first cell of its route that an enemy holds (PLAN 1.14): that cell is where it presses, and where its arrow
 * ends.
 *
 * Asked as the territory system takes a cell since R244a (ADR-1171): by the holders beside it, not by the march's own
 * nation. In the replay a South African division on the Sudan's land pressed on Italy's cells for months under a bold
 * arrow: its nation's front with Italy was free, the Sudan's held, and the Sudan's cells are the only ones that touch
 * them on its side, so none of them is ever taken.
 *
 * And where a route comes to the cell corner-wise since R244c (ADR-1172): a route steps 8-way, and from a cell of its
 * side that touches the foe's at a corner alone no cell of its side touches the one it presses on. R244a asked it then
 * of the march's own nation, as for a landing: Finland's divisions on German-held ground before the Soviet Union's,
 * Germany's front with it held and Finland's free, were drawn advancing in August and September 1944. It is asked of
 * the holder of the cell the route comes from, where that holder is of the march's side.
 */
import { ADVANCE_REACH_KM, pressesAt } from '../shared/advances';
import { frontNeighbours } from '../sim/systems/territory';
import type { Wars } from '../sim/wars';
import { Domain, type World } from '../sim/world';

/** Whether `n`'s cells are of a march of `nation`'s side against `holder`: `nation` itself, or one it fights `holder` beside (`Wars.together`). */
function ofSide(wars: Wars, nation: number, n: number, holder: number): boolean {
  return n !== 0 && wars.atWar(n, holder) && (n === nation || wars.together(nation, n, holder));
}

/**
 * Whether a march of `nation` may take `cell`, held by `holder`, today (ROADMAP R244a, ADR-1171), as the territory
 * system takes a cell (`territorySystem`, PLAN 1.42b): for the holder of a cell beside it (`frontNeighbours`: the
 * 4-neighbours, and a strait's other shores) that is at war with `holder` and not held off from it there
 * (`World.holdsLand`, by cell, so a stage's land in its days), the march's men counted for that holder: its own
 * nation's, or a nation's it fights `holder` beside (`Wars.together`). So a guest on an ally's frozen front presses on
 * a cell no one may take, and one on an ally's fought front, its own nation held off, on a cell its host takes. Where
 * no cell of its side touches the cell, asked of the holder of the cell its route comes to it from (`from`) where that
 * holder is of its side (ROADMAP R244c, ADR-1172: a march that comes to it corner-wise, a guest's from its host's land
 * as its host), else of its own nation, as before (R235: one on the foe's own land, a landing). A free game has no
 * hold: there every march that presses on an enemy's cell may take it, as before.
 */
function mayTake(world: World, nation: number, holder: number, cell: number, from: number, nb: number[]): boolean {
  const ctl = world.cells.controller;
  const wars = world.wars;
  let beside = false;
  for (const a of frontNeighbours(world, cell, nb)) {
    const an = ctl[a]!;
    if (!ofSide(wars, nation, an, holder)) continue;
    if (!world.holdsLand(an, holder, cell)) return true;
    beside = true;
  }
  if (beside) return false;
  const by = from >= 0 && ofSide(wars, nation, ctl[from]!, holder) ? ctl[from]! : nation;
  return !world.holdsLand(by, holder, cell);
}

/**
 * The formations of `ids` whose march is an advance, each with the cell it presses on: a land formation's, of a
 * nation at war, moving and not on the retreat, whose route within ADVANCE_REACH_KM (`kmPerCell`: the map's, as the
 * view's geometry has it) comes to a cell a nation at war with its own holds and it may take today (`pressesAt`). A
 * march whose route is not kept this hour (it is found again at its next step) is none.
 */
export function advancing(world: World, ids: readonly number[], kmPerCell: number): Map<number, number> {
  const c = world.formations.cols;
  const w = world.cells.w;
  const out = new Map<number, number>();
  const fighting = new Set<number>();
  for (const war of world.wars.list) if (war.sides[0].length > 0 && war.sides[1].length > 0) for (const side of war.sides) for (const n of side) fighting.add(n);
  if (fighting.size === 0) return out;
  const reach = ADVANCE_REACH_KM / kmPerCell;
  const holderOf = (cell: number): number => world.cells.controller[cell] ?? 0;
  const atWar = (a: number, b: number): boolean => world.wars.atWar(a, b);
  const nb: number[] = [];
  for (const id of ids) {
    const nation = c.nation[id]!;
    if (c.moving[id] !== 1 || c.retreat[id]! > 0) continue;
    if (!fighting.has(nation) || world.rules?.templates[c.template[id]!]?.domain !== Domain.land) continue;
    const path = world.paths.get(id);
    if (!path) continue;
    const k = pressesAt(path, c.pathStep[id]!, c.x[id]!, c.y[id]!, nation, w, reach, holderOf, atWar, (holder, cell, from) => mayTake(world, nation, holder, cell, from, nb));
    if (k >= 0) out.set(id, path[k]!);
  }
  return out;
}
