/**
 * The orders of a side at sea that nobody gives (ADR-1293): each ship the player has not ordered goes at the
 * nearest of the enemy's ships it can hurt, and closes to its weapon's reach of it; a carrier and a transport keep
 * to the rear. Asked every few minutes of the battle.
 */
import { afloat, between, canHurt, homeX, orderAttack, type SeaBattle, type SeaSide, shipOf } from './seaBattle';
import { SEA_W } from './seaRules';

/** The AI thinks once in this many minutes. */
export const THINK_EVERY = 4;
/** A carrier and a transport stand this far in from their edge, km. */
export const REAR = 5;

export function thinkSea(b: SeaBattle, side: SeaSide): void {
  if (b.over || b.minute % THINK_EVERY !== 0) return;
  const foes = b.ships.filter((o) => o.side !== side && afloat(o));
  for (const s of b.ships) {
    if (s.side !== side || !afloat(s) || s.byHand || b.fleets[s.fleet]!.leaving) continue;
    if (s.rule.cls === 'cv' || s.rule.cls === 'tp') {
      // Behind its side's ships; from the nearest of the enemy's along the edge.
      const x = homeX(side) - Math.sign(homeX(side)) * REAR;
      let near = null as (typeof foes)[number] | null;
      for (const o of foes) if (!near || between(s, o) < between(s, near)) near = o;
      const y = near && between(s, near) < 16 ? s.y + Math.sign(s.y - near.y || 1) * 4 : s.y;
      s.goal = { x: Math.max(-SEA_W / 2 + 1, Math.min(SEA_W / 2 - 1, x)), y };
      s.target = 0;
      continue;
    }
    const had = shipOf(b, s.target);
    if (had && afloat(had) && b.minute % (THINK_EVERY * 3) !== 0) continue;
    let best = 0;
    let bd = Infinity;
    for (const o of foes) {
      if (!canHurt(s.rule, o.rule)) continue;
      // A ship that is leaving is let go for one that fights, unless it is much the nearer.
      const d = between(s, o) + (b.fleets[o.fleet]!.leaving ? 12 : 0);
      if (d < bd) [best, bd] = [o.id, d];
    }
    if (best !== 0) orderAttack(b, [s.id], best, false);
  }
}
