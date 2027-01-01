/**
 * What the foot of each nation wears (ROADMAP R557): its scenario's table (`hats.json`), read at the year its world stands in. The sim knows of none.
 */
import { dateOfTick } from '../shared/calendar';
import type { Worn } from '../shared/unitLooks';
import type { ScenarioContent } from '../sim/content';
import { knowsTechs, techMask } from '../sim/tech';
import type { World } from '../sim/world';

/** What the foot of nation `id` wears; undefined: what the types of its units do. */
export type HatOf = (id: number) => Worn | undefined;

/** The same in `year`, by a scenario's table: a nation's latest row, or for one that has no row at all the latest of those for all. */
export function hatsIn({ hats, nations }: Pick<ScenarioContent, 'hats' | 'nations'>, year: number): HatOf {
  const named = new Map<number, Worn | undefined>();
  let rest: Worn | undefined;
  for (const h of hats) {
    const worn: Worn = { hat: h.hat, ...(h.militia ? { militia: true } : {}) };
    if (h.nation === undefined) {
      if (h.from <= year) rest = worn;
      continue;
    }
    const id = nations.findIndex((n) => n.tag === h.nation) + 1;
    named.set(id, h.from <= year ? worn : named.get(id));
  }
  return (id) => (named.has(id) ? named.get(id) : rest);
}

/** Whose foot fires lying down: who has a rifle that loads at the breech (ROADMAP R559); in a world without the arms of the century nobody's. */
export function lyingIn(world: World): (id: number) => boolean {
  const k = world.warfare && world.rules ? world.rules.techs.findIndex((t) => t.id === 'breech_loader') : -1;
  const mask = techMask(k < 0 ? [] : [k]);
  return (id) => k >= 0 && knowsTechs(world, id, mask);
}

/** The same of a world as it stands, worked out anew when its year turns. */
export class Hats {
  private year = NaN;
  private content: ScenarioContent | null = null;
  private worn: HatOf = () => undefined;

  of(world: World, content: ScenarioContent): HatOf {
    const { year } = dateOfTick(world.startDay, world.tick);
    if (year !== this.year || content !== this.content) [this.year, this.content, this.worn] = [year, content, hatsIn(content, year)];
    return this.worn;
  }
}
