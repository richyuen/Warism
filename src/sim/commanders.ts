/**
 * Commanders (ROADMAP R553, ADR-1448): the captains of a scenario's time (`data/scenarios/<year>/commanders.json`), on the new-game option `heroes`, as 1938 has its heroes.
 *
 * A commander is a man, not a formation of his own. At every hour he is with one formation of his nation's army, and where it is (`Commander.at`); or on his way to one
 * (`to`: RIDE cells a day, straight, by ship over water); or a prisoner (`captor`). He is in service from the file's `from` (none: from the start) to its `until`, while his nation
 * lives and has an army, and comes to that formation of it which is nearest his place (`arrive`).
 *
 * What he is worth (`Captain.worth`): in a battle in the open he is at (within END_CELLS of it, as those who stand by), his whole camp fires by so much the better; of two at one
 * battle the better one counts (`ledAt`, `fieldBattles.ts`). The generals' plans take what stands within AROUND of him for so much the stronger (`ledBy`, `mightOf`).
 *
 * Where he goes (`choose`), once a day while his nation is at war or prepares one (`massing.ts`): to that army of it where he is of the most use, by its strength, by how near the
 * enemy is, and by who leads it already; the best man first. He leaves no fight. In peace he stays where he is. The player sends him to a formation (`sendCommander`), and
 * there he stays until he is sent elsewhere, let go, or without it.
 *
 * Without his formation (destroyed, or another state's now) he goes to one of his own within TAKEN_IN of him; else, with an enemy within CAUGHT, he is a prisoner until the two are at
 * peace or PRISON days are over (Blücher, taken at Ratekau in November 1806, was exchanged in March 1807); else he rides to the nearest of his own. Within SHORE of water that no
 * enemy's ships hold nobody takes him: a boat has him off, as the armies of Corunna and Walcheren were had off. Nor does a formation that goes over to another state: Radetzky left Milan
 * in March 1848 with those who did not.
 */
import { dayOfIso } from '../shared/calendar';
import type { CommanderDef } from './data/schemas';
import { cellOf } from './data/terrain';
import { cellDist } from './systems/elements';
import { END_CELLS } from './systems/majorBattles';
import type { World } from './world';

/** What stands within this of a commander is led by him, to a plan (`ABOUT` of `ai/fieldArmies.ts`); cells of the map's default size, as every length of theirs. */
const AROUND = 5;

/** A commander in service. State (`World.commanders`). */
export interface Commander {
  /** His row in the scenario's file. */
  row: number;
  /** Where he is while with no formation, cells. */
  x: number;
  y: number;
  /** The formation he is with; 0: none. */
  at: number;
  /** The one he rides to; 0: none. */
  to: number;
  /** The nation he is a prisoner of; 0: he is free. */
  captor: number;
  /** A prisoner's: the tick he is let go on at the latest. */
  free: number;
  /** 1: the player sent him to the formation he is with, or rides to: he stays. */
  kept: number;
}

/** What the scenario's file has of a commander, bound to its world. */
export interface Captain {
  id: string;
  nation: number;
  worth: number;
  /** His place as he comes into service, cells. */
  x: number;
  y: number;
  /** The first tick of his service and the first one after it; -Infinity, Infinity: always. */
  from: number;
  until: number;
  /** Whether he dies then, or goes home. */
  dies: boolean;
}

/** The commanders of a scenario's file, which starts on the day `start`, on its map of `w` × `h` cells, by their rows. Not state (`World.captains`). */
export function captainsOf(defs: readonly CommanderDef[], nations: ReadonlyMap<string, number>, start: string, w: number, h: number): Captain[] {
  const at = (iso: string): number => (dayOfIso(iso) - dayOfIso(start)) * 24;
  return defs.map((d) => {
    const [x, y] = cellOf(d.at[0], d.at[1], w, h);
    return { id: d.id, nation: nations.get(d.nation) ?? 0, worth: d.worth, x, y, from: d.from === undefined ? -Infinity : at(d.from), until: d.until === undefined ? Infinity : at(d.until), dies: d.dies === true };
  });
}

/** The place of commander `c`: his formation's, or on his way his own. */
export function placeOf(world: World, c: Commander): [number, number] {
  const f = world.formations.cols;
  return c.at !== 0 ? [f.x[c.at]!, f.y[c.at]!] : [c.x, c.y];
}

/** A formation is no more, at (x, y) (`destroyFormation`): whoever is with it, or rides to it, is without one. */
export function commandersWithout(world: World, id: number, x: number, y: number): void {
  for (const c of world.commanders ?? []) {
    if (c.at === id) [c.at, c.x, c.y, c.kept] = [0, x, y, 0];
    if (c.to === id) [c.to, c.kept] = [0, 0];
  }
}

/** Those with a formation, or on their way, by nation: asked for each formation of a plan, and kept for the tick. Not state. */
const LED = new WeakMap<World, { tick: number; of: Map<number, { x: number; y: number; worth: number }[]> }>();

/** What a formation of nation `n` at (x, y) is worth to a plan by who leads it: that of the best of its nation's commanders within AROUND; 1 with none. */
export function ledBy(world: World, id: number): number {
  if (!world.commanders || world.commanders.length === 0) return 1;
  const f = world.formations.cols;
  let kept = LED.get(world);
  if (kept?.tick !== world.tick) {
    const of = new Map<number, { x: number; y: number; worth: number }[]>();
    for (const c of world.commanders) {
      if (c.at === 0 || !world.formations.has(c.at)) continue;
      const m = world.captains[c.row]!;
      const [x, y] = placeOf(world, c);
      const l = of.get(m.nation);
      if (l) l.push({ x, y, worth: m.worth });
      else of.set(m.nation, [{ x, y, worth: m.worth }]);
    }
    LED.set(world, (kept = { tick: world.tick, of }));
  }
  let best = 1;
  for (const m of kept.of.get(f.nation[id]!) ?? []) if (m.worth > best && cellDist(world, f.x[id]!, f.y[id]!, m.x, m.y) <= world.atSize(AROUND)) best = m.worth;
  return best;
}

/** What the fire of the camp of the nations `camp` in a battle at (x, y) is worth by who leads it there: that of the best of its commanders; 1 with none. */
export function ledAt(world: World, camp: readonly number[], x: number, y: number): number {
  let best = 1;
  for (const c of world.commanders ?? []) {
    const m = world.captains[c.row]!;
    if (c.at === 0 || m.worth <= best || !camp.includes(m.nation) || !world.formations.has(c.at)) continue;
    const [cx, cy] = placeOf(world, c);
    if (cellDist(world, cx, cy, x, y) <= world.atSize(END_CELLS)) best = m.worth;
  }
  return best;
}
