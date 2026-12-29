/**
 * What the page is told of a scenario's fortresses (ROADMAP R528): the places themselves, with the towns; and, in each snapshot, the sieges that go on.
 */
import type { FortInfo } from '../shared/protocol';
import { siegesNow } from '../sim/systems/sieges';
import type { World } from '../sim/world';

/** The fortresses of `world` on its map; undefined for a world without. `nameOf`: a town's name by its row. */
export function fortList(world: World, nameOf: (city: number) => string): FortInfo[] | undefined {
  if (!world.forts) return undefined;
  const cc = world.cities.cols;
  return world.forts.of(world).map((f) => {
    const [x, y] = f.city !== 0 ? [cc.x[f.city]!, cc.y[f.city]!] : world.cellPoint(f.cell);
    return { id: f.id, city: f.city, name: (f.city !== 0 ? nameOf(f.city) : '') || f.name, x, y, men: f.garrison, holds: f.holds, ...(f.sea ? { sea: true as const } : {}) };
  });
}

/** A snapshot's sieges (`Snapshot.sieges`), SIEGE_STRIDE each. */
export function siegeSection(world: World): Float32Array {
  if (world.sieges.length === 0) return new Float32Array(0);
  const cc = world.cities.cols;
  return Float32Array.from(
    siegesNow(world).flatMap(({ s, f, men, inside, left }) => {
      const [x, y] = f.city !== 0 ? [cc.x[f.city]!, cc.y[f.city]!] : world.cellPoint(f.cell);
      return [f.id, x, y, s.of, s.by, s.spent, (world.tick - s.since) / 24, left, men, inside];
    }),
  );
}
