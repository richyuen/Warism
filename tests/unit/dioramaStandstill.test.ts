import { describe, expect, it } from 'vitest';
import { thinkSide } from '../../src/app/diorama/ai';
import { living, newBattle, orderMove, stepBattle, takeEvents, takeOver, type Battle } from '../../src/app/diorama/battle';
import { parseForces } from '../../src/app/diorama/forces';
import { landOf } from '../../src/app/diorama/maps';
import { BATTLE_GROUP, LIMIT_HOURS } from '../../src/app/diorama/rules';
import { Standstill, STILL_HOURS } from '../../src/app/diorama/standstill';

// ROADMAP R502 (critic run 103, R103-N2): a battle by hand can stand still for good, and the page says so.

const meeting = (seed: number, map = 'ridge'): Battle => {
  const b = newBattle(landOf(map, seed, false), ['FRA', 'GER'], BATTLE_GROUP, seed, {});
  b.sides[0].ai = true;
  return b;
};
/** Steps `b` until `hour`, both AIs thinking; the first hour it is said to stand still, or -1. */
function fight(b: Battle, w: Standstill, hour: number, ai: readonly (0 | 1)[] = [0, 1]): number {
  while (!b.over && b.hour < hour) {
    for (const s of ai) thinkSide(b, s);
    stepBattle(b, 1);
    takeEvents(b);
    if (w.watch(b)) return b.hour;
  }
  return -1;
}

describe('a battle that stands still (R502)', () => {
  it('nobody ordered anywhere: said after two minutes of the clock, not before', () => {
    const b = meeting(3);
    const at = fight(b, new Standstill(), 1000, []);
    expect(at).toBeGreaterThanOrEqual(STILL_HOURS);
    expect(at).toBeLessThan(STILL_HOURS + 5);
  });

  it('battles between the AIs that are fought to their end never say it', () => {
    let fought = 0;
    for (const map of ['ridge', 'meadow', 'city'])
      for (const seed of [1, 2, 3]) {
        const b = meeting(seed, map);
        const w = new Standstill();
        let said = -1;
        while (!b.over && b.hour < LIMIT_HOURS - 2) {
          const at = fight(b, w, b.hour + 1);
          if (at >= 0 && said < 0) said = at;
        }
        // Ended by the rules' limit, it was not fought out.
        if (!b.over) continue;
        fought++;
        expect(said, `${map} ${seed}`).toBe(-1);
      }
    // Some 25 s alone, over 100 with the whole suite beside it.
    expect(fought).toBeGreaterThan(5);
  }, 300_000);

  it('a scratch does not end it; a loss worth the name does, and an order of the player\'s', () => {
    const b = meeting(3);
    const w = new Standstill();
    expect(fight(b, w, 1000, [])).toBeGreaterThan(0);
    living(b, 0)[0]!.units *= 0.98;
    expect(w.watch(b)).toBe(true);
    for (const e of living(b, 1)) e.units *= 0.9;
    expect(w.watch(b), 'a tenth of a side lost').toBe(false);
    expect(fight(b, w, b.hour + 1000, [])).toBeGreaterThan(0);
    w.reset();
    expect(w.watch(b), 'ordered').toBe(false);
  });

  it('a slow bleed, a hundredth and a half of a side in two minutes, does not take it back', () => {
    const b = meeting(3);
    const w = new Standstill();
    expect(fight(b, w, 1000, [])).toBeGreaterThan(0);
    for (let k = 0; k < 3.5 * STILL_HOURS; k++) {
      for (const e of living(b, 0)) e.units *= 1 - 0.015 / STILL_HOURS;
      stepBattle(b, 1);
      takeEvents(b);
      expect(w.watch(b), `hour ${Math.round(b.hour)}`).toBe(true);
    }
  });

  // The critic's case, on other fields: a Maus sent off and left there, the infantry about it neither hurting it nor hurt.
  it('a tank ordered away that nobody can hurt: said, though the enemy moves to and fro', () => {
    for (const map of ['meadow', 'marsh', 'desert']) {
      const b = newBattle(landOf(map, 7, false), ['GER', 'FRA'], BATTLE_GROUP, 7, { forces: [parseForces('hero_maus', 1), parseForces('infantry_div%0.08', 101)] });
      b.sides[0].ai = true;
      const mine = living(b, 0)[0]!;
      takeOver(b, [mine.id]);
      orderMove(b, [mine.id], mine.x - 1, mine.y - 7, true);
      const at = fight(b, new Standstill(), 600);
      expect(at, map).toBeGreaterThanOrEqual(STILL_HOURS);
    }
  });

  it('a battle over, or given up, is not one', () => {
    const b = meeting(3);
    const w = new Standstill();
    expect(fight(b, w, 1000, [])).toBeGreaterThan(0);
    b.conceded = 0;
    expect(w.watch(b)).toBe(false);
  });
});
