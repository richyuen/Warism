import { geometryOf } from '../../src/shared/scenarios';
import { planArmies } from '../../src/sim/ai/fieldArmies';
import { cellOf } from '../../src/sim/data/terrain';
import { TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import type { World } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';

/** Staged plans of the generals (`src/sim/ai/fieldArmies.ts`) on the map of 1805 at M: nobody in the field but who is put there. */
export const { w: W, h: H } = geometryOf('1805', 'M');
export type Place = readonly [lon: number, lat: number];
export const cellAt = ([lon, lat]: Place): number => {
  const [x, y] = cellOf(lon, lat, W, H).map(Math.floor) as [number, number];
  return y * W + x;
};
/** Between two cells, in cells. */
export const apart = (a: number, b: number): number => Math.hypot((a % W) - (b % W), Math.floor(a / W) - Math.floor(b / W));

/** The states of `side` at war with `foes`, those attacking. Nobody in the field, no AI, no rising. */
export function atWar(foes: number[], side: number[]): { sim: Sim; w: World } {
  const sim = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', 'M'), options: { size: 'M' } });
  const w = sim.world;
  w.risings = null;
  w.settings.aiEnabled = false;
  for (const f of w.formations.ids()) destroyFormation(w, f);
  for (const x of [...w.wars.list]) w.wars.end(x);
  w.wars.start(foes, side, w.tick);
  return { sim, w };
}
/** `count` line divisions of nation `n` at a place; `holds`: on ground that is its own from then on, where an enemy held it. */
export function stand(w: World, n: number, count: number, at: Place, holds = true): number[] {
  const t = TEMPLATES_1805.findIndex((q) => q.id === 'line_division');
  const c = cellAt(at);
  if (holds && w.wars.atWar(n, w.cells.controller[c]!)) w.setController(c, n);
  return Array.from({ length: count }, () => {
    const f = w.formations.create();
    const k = w.formations.cols;
    [k.nation[f], k.template[f], k.x[f], k.y[f], k.supply[f], k.org[f]] = [n, t, (c % W) + 0.5, Math.floor(c / W) + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
}
/** A day's plans. */
export function plan(w: World): void {
  const from = w.tick;
  for (let q = 0; q < 4; q++) {
    w.tick = from + 6 * q;
    planArmies(w);
  }
  w.tick = from;
}
/** Of `ids`, who marches to within `r` cells of a place, and who to anywhere else. */
export function going(w: World, ids: readonly number[], at: Place, r = 5): [there: number, elsewhere: number] {
  const f = w.formations.cols;
  const goes = ids.filter((k) => f.moving[k] === 1);
  const there = goes.filter((k) => apart(f.targetCell[k]!, cellAt(at)) <= r).length;
  return [there, goes.length - there];
}
