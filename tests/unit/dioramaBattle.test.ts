/**
 * The diorama's battle on open country (ADR-1265, ADR-1266): the field is fair, a battle between the two AIs
 * is fought to an end with no one where it cannot be, the same seed gives the same battle, and the player's
 * orders are carried out.
 */
import { describe, expect, it } from 'vitest';
import { thinkSide } from '../../src/app/diorama/ai';
import { isMoving, living, newBattle, orderAttack, orderHold, orderMove, stepBattle, takeEvents, type Battle, type BattleEvent } from '../../src/app/diorama/battle';
import { canStand, groundAt, kindAt, navCost, onField, type Land } from '../../src/app/diorama/land';
import { landOf, MAP_NAMES } from '../../src/app/diorama/maps';
import { BATTLE_GROUP, Terrain, unitRule } from '../../src/app/diorama/rules';

const UNITS = ['infantry', 'tank_light', 'artillery'];
const TAGS: [string, string] = ['FRA', 'GER'];
/** Hours within which a battle between the AIs is over. */
const LIMIT = 1200;

/** Steps a battle by the hour as the page does: each side thinks on the hour (`sides`), then the hour is fought. */
function fight(b: Battle, hours: number, sides: readonly (0 | 1)[], each?: (events: BattleEvent[]) => void): void {
  const until = b.hour + hours;
  while (!b.over && b.hour < until - 1e-9) {
    for (const s of sides) thinkSide(b, s);
    for (let k = 0; k < 20 && !b.over; k++) {
      stepBattle(b, 0.05);
      const events = takeEvents(b);
      if (each) each(events);
    }
  }
}

/** A line of the state that two battles alike share. */
const print = (b: Battle): string => b.elements.map((e) => `${e.x.toFixed(4)},${e.y.toFixed(4)},${e.units.toFixed(3)},${e.out ? 1 : 0}`).join(';') + `|${b.hour.toFixed(2)}|${b.over?.winner ?? '-'}`;

/** What is wrong with where the living stand, if anything. */
function misplaced(b: Battle, land: Land): string[] {
  const out: string[] = [];
  const alive = living(b);
  for (const e of alive) {
    if (!onField(land, e.x, e.y)) out.push(`#${e.id} off the field at ${e.x.toFixed(2)},${e.y.toFixed(2)}`);
    else if (!canStand(land, e.rule, e.x, e.y)) out.push(`#${e.id} on ground it cannot enter at ${e.x.toFixed(2)},${e.y.toFixed(2)}`);
    if (!(e.units > 0) || !(e.org >= 0)) out.push(`#${e.id} with ${e.units} left and org ${e.org}`);
  }
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const p = alive[i]!;
      const q = alive[j]!;
      if (p.side === q.side) continue;
      const over = p.rule.radius + q.rule.radius - Math.hypot(p.x - q.x, p.y - q.y);
      if (over > 0.12) out.push(`#${p.id} and #${q.id}, enemies, on one spot (${over.toFixed(2)} of their footprints)`);
    }
  }
  return out;
}

describe('the diorama: the field', () => {
  it.each(MAP_NAMES)('%s is the same turned half about its middle', (name) => {
    const land = landOf(name);
    const { cols, rows } = land;
    let kinds = 0;
    let height = 0;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = j * cols + i;
        const t = (rows - 1 - j) * cols + (cols - 1 - i);
        if (land.kinds[a] !== land.kinds[t]) kinds++;
        height = Math.max(height, Math.abs(land.ground[a]! - land.ground[t]!));
      }
    }
    // What one side has of cover and of ground no one can stand on, the other has: a church's nave on one
    // bank alone won that bank's side eighteen battles of twenty.
    expect(kinds).toBe(0);
    expect(height).toBeLessThan(1e-6);
    const twins = new Set(land.solids.map((s) => `${s.x.toFixed(3)},${s.y.toFixed(3)},${s.r}`));
    for (const s of land.solids) expect(twins.has(`${(-s.x).toFixed(3)},${(-s.y).toFixed(3)},${s.r}`), `a twin of the solid at ${s.x},${s.y}`).toBe(true);
    for (const unit of UNITS) {
      const cost = navCost(land, unitRule(unit));
      let unlike = 0;
      let open = 0;
      for (let n = 0; n < cost.length; n++) {
        const m = cost.length - 1 - n;
        if (cost[n] !== cost[m]) unlike++;
        if (cost[n]! < Infinity) open++;
      }
      expect(unlike, `${unit}: points of the march's grid unlike their twins`).toBe(0);
      expect(open).toBeGreaterThan(cost.length * 0.6);
    }
    expect(land.deploy[0].x).toBe(-land.deploy[1].x);
    expect(land.deploy[0].y).toBe(-land.deploy[1].y);
  });

  it.each(MAP_NAMES)('%s has ground of every kind a battle is fought over, and dry land where the sides form up', (name) => {
    const land = landOf(name);
    const seen = new Set<number>();
    for (let y = -land.d / 2; y <= land.d / 2; y += land.cell) for (let x = -land.w / 2; x <= land.w / 2; x += land.cell) seen.add(kindAt(land, x, y));
    for (const k of [Terrain.grassland, Terrain.forest, Terrain.hills, Terrain.urban, Terrain.solid]) expect(seen.has(k), `kind ${k}`).toBe(true);
    for (const at of land.deploy) expect(groundAt(land, at.x, at.y)).toBeGreaterThan(0);
  });
});

describe('the diorama: a battle', () => {
  it.each(MAP_NAMES)('on %s the sides form up as each other turned about, each ball on ground it can stand on', (name) => {
    const land = landOf(name);
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3);
    const n = b.elements.length / 2;
    expect(n).toBe(BATTLE_GROUP.reduce((s, g) => s + g.count, 0));
    for (let k = 0; k < n; k++) {
      const p = b.elements[k]!;
      const q = b.elements[k + n]!;
      expect(p.side).toBe(0);
      expect(q.side).toBe(1);
      expect(q.rule.id).toBe(p.rule.id);
      expect(q.x).toBeCloseTo(-p.x, 9);
      expect(q.y).toBeCloseTo(-p.y, 9);
      expect(p.x).toBeLessThan(0);
    }
    expect(misplaced(b, land)).toEqual([]);
    // No two on one spot, of either side.
    for (const p of b.elements) for (const q of b.elements) if (p.id < q.id) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan((p.rule.radius + q.rule.radius) * 0.9);
  });

  it.each(MAP_NAMES)('on %s the two AIs fight to an end, no one where it cannot be, and each side wins some', (name) => {
    const land = landOf(name);
    const wins = [0, 0];
    for (let seed = 1; seed <= 8; seed++) {
      const b = newBattle(land, TAGS, BATTLE_GROUP, seed);
      const men = [b.sides[0].men, b.sides[1].men];
      let fired = 0;
      let out = 0;
      const wrong: string[] = [];
      while (!b.over && b.hour < LIMIT) {
        fight(b, 1, [0, 1], (events) => {
          for (const ev of events) {
            if (ev.type === 'fire') fired++;
            if (ev.type === 'hit' && ev.out) out++;
          }
        });
        if (wrong.length < 5) wrong.push(...misplaced(b, land).map((w) => `seed ${seed}, hour ${b.hour.toFixed(0)}: ${w}`));
        for (const s of [0, 1] as const) {
          expect(b.sides[s].men).toBeLessThanOrEqual(men[s]! + 1e-6);
          men[s] = b.sides[s].men;
          expect(b.sides[s].org).toBeGreaterThanOrEqual(0);
        }
      }
      expect(wrong).toEqual([]);
      expect(b.over, `seed ${seed}: over within ${LIMIT} hours`).not.toBeNull();
      // Fought, not walked: shots, and balls knocked out; and not over before an order could be given.
      expect(fired).toBeGreaterThan(50);
      expect(out).toBeGreaterThan(0);
      expect(b.over!.hour).toBeGreaterThan(40);
      expect(b.sides[b.over!.winner === 0 ? 1 : 0].broke).toBe(true);
      wins[b.over!.winner]!++;
    }
    expect(wins[0]! + wins[1]!).toBe(8);
    expect(wins[0]).toBeGreaterThan(0);
    expect(wins[1]).toBeGreaterThan(0);
  });

  it('is the same battle for the same seed, and another for another', () => {
    const land = landOf('meadow');
    const run = (seed: number): string => {
      const b = newBattle(land, TAGS, BATTLE_GROUP, seed);
      fight(b, 60, [0, 1]);
      return print(b);
    };
    expect(run(11)).toBe(run(11));
    expect(run(11)).not.toBe(run(12));
  });

  it('the beaten side leaves the field by its own edge', () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 2);
    fight(b, LIMIT, [0, 1]);
    expect(b.over).not.toBeNull();
    const loser = b.over!.winner === 0 ? 1 : 0;
    const left = living(b, loser).length;
    for (let h = 0; h < 300 && living(b, loser).length > 0; h++) stepBattle(b, 1);
    expect(left).toBeGreaterThan(0);
    expect(living(b, loser).length).toBe(0);
    expect(b.elements.filter((e) => e.side === loser && e.fled).length).toBe(left);
    for (const e of b.elements) if (e.side === loser && e.fled) expect(Math.abs(e.x - (loser === 0 ? -1 : 1) * (land.w / 2))).toBeLessThan(0.5);
  });
});

describe("the diorama: the player's orders", () => {
  it.each(MAP_NAMES)('on %s a march sets its balls down in line about the place, apart, and they get there', (name) => {
    const land = landOf(name);
    const b = newBattle(land, TAGS, BATTLE_GROUP, 5);
    const ids = living(b, 0).map((e) => e.id);
    const to = { x: land.deploy[0].x + 2.5, y: 1.5 };
    expect(orderMove(b, ids, to.x, to.y)).toBe(ids.length);
    for (const id of ids) expect(isMoving(b.elements[id]!)).toBe(true);
    // The other side stands: nothing but the march.
    fight(b, 30, []);
    const mine = living(b, 0);
    expect(mine.length).toBe(ids.length);
    for (const e of mine) {
      expect(isMoving(e), `#${e.id} has arrived`).toBe(false);
      // Eight in the front rank, 1.3 apart: the line's ends are 4.55 from its middle.
      expect(Math.hypot(e.x - to.x, e.y - to.y)).toBeLessThan(5.5);
    }
    for (const p of mine) for (const q of mine) if (p.id < q.id) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan((p.rule.radius + q.rule.radius) * 0.85);
    expect(misplaced(b, land)).toEqual([]);
    // Rifles and tanks in front, the guns behind them: farther from the enemy's line.
    const mean = (gun: boolean): number => {
      const of = mine.filter((e) => e.rule.gun === gun);
      return of.reduce((s, e) => s + e.x, 0) / of.length;
    };
    expect(mean(true)).toBeLessThan(mean(false));
  });

  it('a march into the river ends on the bank, and one over it goes by the bridge or a ford', () => {
    const land = landOf('meadow');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 5);
    const rifle = living(b, 0).find((e) => e.rule.model === 'infantry')!;
    // Deep water between a ford and a bridge: no one stands there.
    let wet = { x: 0, y: 0 };
    for (let y = 3.5; y <= 5.5 && wet.y === 0; y += land.cell) for (let x = -10; x <= 10; x += land.cell) if (kindAt(land, x, y) === Terrain.water) wet = { x, y };
    expect(kindAt(land, wet.x, wet.y)).toBe(Terrain.water);
    expect(orderMove(b, [rifle.id], wet.x, wet.y)).toBe(1);
    expect(rifle.goal).not.toBeNull();
    expect(canStand(land, rifle.rule, rifle.goal!.x, rifle.goal!.y)).toBe(true);
    // Over the river: the way is by the bridge (or a ford), never through deep water.
    expect(orderMove(b, [rifle.id], wet.x + 7, wet.y)).toBe(1);
    let crossed = false;
    // A field sixty across: the march is long.
    for (let h = 0; h < 400 && isMoving(rifle); h++) {
      for (let k = 0; k < 20; k++) {
        stepBattle(b, 0.05);
        expect(kindAt(land, rifle.x, rifle.y)).not.toBe(Terrain.water);
        if (rifle.x > wet.x + 2) crossed = true;
      }
    }
    expect(crossed).toBe(true);
    expect(isMoving(rifle)).toBe(false);
    expect(rifle.x).toBeGreaterThan(wet.x + 4);
  });

  it('an attack goes to where it bears and fires at the enemy named; a halt stops a march', () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 9);
    const mine = living(b, 0).filter((e) => e.rule.model === 'infantry').map((e) => e.id);
    const foe = living(b, 1).find((e) => e.rule.model === 'infantry')!;
    orderAttack(b, mine, foe.id);
    let at = 0;
    let other = 0;
    // The enemy's line is forty-four away.
    fight(b, 260, [], (events) => {
      for (const ev of events) {
        if (ev.type !== 'fire' || !mine.includes(ev.shooter)) continue;
        if (ev.target === foe.id) at++;
        else other++;
      }
    });
    expect(at).toBeGreaterThan(5);
    // While the enemy named is in reach they fire at no other (once it is out, at whom they can).
    expect(at).toBeGreaterThan(other);
    const c = newBattle(land, TAGS, BATTLE_GROUP, 9);
    const ids = living(c, 0).map((e) => e.id);
    orderMove(c, ids, 0, 0);
    fight(c, 2, []);
    orderHold(c, ids);
    const where = ids.map((id) => [c.elements[id]!.x, c.elements[id]!.y]);
    fight(c, 3, []);
    ids.forEach((id, k) => {
      expect(isMoving(c.elements[id]!)).toBe(false);
      // Balls that stand part where their footprints met on the march, and no more.
      expect(Math.hypot(c.elements[id]!.x - where[k]![0]!, c.elements[id]!.y - where[k]![1]!)).toBeLessThan(0.6);
    });
  });
});
