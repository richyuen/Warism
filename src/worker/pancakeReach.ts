/**
 * The ground God Mode's pancake flattens, for the page to draw (ROADMAP R432): the page has no projection of its own
 * (SPEC §2.1), so the reach goes with the pancake's message, in cells.
 */
import { PANCAKE_KM } from '../sim/systems/pancake';
import { navOf, type World } from '../sim/world';

/** The cells the pancake's flop reaches from row `y`, east-west and north-south: `PANCAKE_KM` by the km of a cell there, as `crush` measures. */
export function pancakeReachCells(world: World, y: number): [number, number] {
  const g = navOf(world).grid;
  const row = Math.min(g.h - 1, Math.max(0, Math.floor(y)));
  return [PANCAKE_KM / g.kx[row]!, PANCAKE_KM / g.ky[row]!];
}
