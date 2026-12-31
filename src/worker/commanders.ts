/** What the page is told of the commanders (ROADMAP R553b, ADR-1449): where each is, for the map; who serves a nation and what he does, for its Overview and its formations' panels. */
import type { CommanderStat, SnapshotCommander } from '../shared/protocol';
import { placeOf } from '../sim/commanders';
import { ridesFor } from '../sim/systems/commanders';
import type { World } from '../sim/world';

/** The place of every commander, by his row: what the next snapshot has as where he was a tick before. */
export function commanderPlaces(world: World): Map<number, readonly [number, number]> {
  return new Map((world.commanders ?? []).map((c) => [c.row, placeOf(world, c)]));
}

/** The commanders on the map: all in service but the prisoners; `before`: their places a tick before. None in a world without. */
export function commanderSection(world: World, before: ReadonlyMap<number, readonly [number, number]>): SnapshotCommander[] {
  return (world.commanders ?? []).flatMap((c) => {
    if (c.captor !== 0) return [];
    const m = world.captains[c.row]!;
    const [x, y] = placeOf(world, c);
    const [prevX, prevY] = before.get(c.row) ?? [x, y];
    return [{ row: c.row, nation: m.nation, nameKey: `commander.${m.id}`, x, y, prevX, prevY, formation: c.at || c.to, riding: c.at === 0 }];
  });
}

/** By nation its commanders in service, in the order of the file. */
export function commandersOf(world: World): Map<number, CommanderStat[]> {
  const of = new Map<number, CommanderStat[]>();
  for (const c of world.commanders ?? []) {
    const m = world.captains[c.row]!;
    const state = c.captor !== 0 ? 'prisoner' : c.at === 0 ? 'riding' : 'with';
    const days = state === 'prisoner' ? Math.max(0, Math.ceil((c.free - world.tick) / 24)) : state === 'riding' ? Math.ceil(ridesFor(world, c)) : 0;
    const list = of.get(m.nation) ?? [];
    list.push({ row: c.row, nameKey: `commander.${m.id}`, worth: m.worth, formation: c.at || c.to, state, captor: c.captor, days, kept: c.kept === 1 });
    of.set(m.nation, list);
  }
  return of;
}
