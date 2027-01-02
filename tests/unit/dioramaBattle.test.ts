/**
 * The diorama's battle on open country (ADR-1265, ADR-1266): the field is fair, a battle between the two AIs
 * is fought to an end with no one where it cannot be, the same seed gives the same battle, and the player's
 * orders are carried out.
 */
import { describe, expect, it } from 'vitest';
import { thinkSide } from '../../src/app/diorama/ai';
import { fieldForces, formationOf, MAX_BALLS, parseForces, parseWings, TEMPLATE_IDS, type Forces, type Wings } from '../../src/app/diorama/forces';
import {
  addElement, aiAlone, ashore, callReserve, canPursue, canReserve, concede, endPursuit, handBack, heightFire, inWorks, isMoving, lineSlots, living, newBattle, orderAttack, orderHold, orderLine, orderMove, preys, pursue, reachAt, reachOf, resultOf, spotted, takeOver, stepBattle, takeEvents, volley,
  type Battle, type BattleEvent, type Plan,
} from '../../src/app/diorama/battle';
import { canStand, groundAt, heightAt, kindAt, navCost, onField, reachFrom, routeTo, type Land } from '../../src/app/diorama/land';
import { ALL_MAPS, isMap, landingOf, landOf, mapOfSeed, MAP_NAMES } from '../../src/app/diorama/maps';
import { AA_FIRE as GAME_AA_FIRE, BREAK_OFF as GAME_BREAK_OFF, DISPERSED_STRIKE as GAME_DISPERSED_STRIKE, STRIKE_FIRE as GAME_STRIKE_FIRE } from '../../src/sim/systems/airCombat';
import * as air from '../../src/app/diorama/rules';
import { LANDING_ORG as GAME_LANDING_ORG } from '../../src/sim/systems/amphibious';
import {
  ATTACK_GROUPS, enterHours, TERRAIN, ATTACK_SUPPLY_LOSS, BATTLE_GROUP, HEIGHT_FIRE_MAX, HEIGHT_FIRE_MIN, inClimate, isNight, LANDING_HOURS, LANDING_ORG, LIMIT_HOURS, NIGHT_SIGHT, ORG_FIRE, RESERVE_GROUP, RESERVE_HOURS, RETREAT_ORG, STALL_HOURS, Terrain, TOWN_HOURS, unitRule, WEATHER, WEATHERS, WORKS, WORKS_REACH,
} from '../../src/app/diorama/rules';
import { fieldOf, SPEC_TERRAINS } from '../../src/app/diorama/spec';
import { FIELD_D, FIELD_W, inland, makeCountry, MAP_KINDS, SET_PIECES, type MapKind } from '../../src/app/diorama/terrain';

const UNITS = ['infantry', 'tank_light', 'artillery'];
/**
 * The ground a kind of country must have: the first five's as it always was; a desert has no wood and no grass, a
 * tundra no grass, a fen no hills to speak of (ADR-1274). Each has its own open ground, a town and walls.
 */
const USUAL: readonly number[] = [Terrain.grassland, Terrain.forest, Terrain.hills, Terrain.urban, Terrain.solid];
const GROUND: Readonly<Record<string, readonly number[]>> = {
  desert: [Terrain.desert, Terrain.hills, Terrain.urban, Terrain.solid],
  tundra: [Terrain.tundra, Terrain.forest, Terrain.hills, Terrain.urban, Terrain.solid],
  marsh: [Terrain.grassland, Terrain.forest, Terrain.marsh, Terrain.urban, Terrain.solid],
};
const groundOfKind = (name: string): readonly number[] => GROUND[name] ?? USUAL;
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
    for (const k of groundOfKind(name)) expect(seen.has(k), `kind ${k}`).toBe(true);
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

  /** Who won the battle of `seed` on `name`: fought once, and judged as it goes. */
  const won = new Map<string, 0 | 1>();
  const fought = (name: (typeof MAP_NAMES)[number], seed: number): 0 | 1 => {
    const known = won.get(`${name} ${seed}`);
    if (known !== undefined) return known;
    const land = landOf(name);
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
    won.set(`${name} ${seed}`, b.over!.winner);
    return b.over!.winner;
  };
  // A battle a case: eight in one came to the time that a test has (ROADMAP R591).
  const EIGHT = [1, 2, 3, 4, 5, 6, 7, 8];
  it.each(MAP_NAMES.flatMap((name) => EIGHT.map((seed) => [name, seed] as const)))('on %s the two AIs fight to an end, no one where it cannot be: battle %i', (name, seed) => {
    expect([0, 1]).toContain(fought(name, seed));
  });

  it.each(MAP_NAMES)('on %s each side wins some of the eight', (name) => {
    const wins = [0, 0];
    for (const seed of EIGHT) wins[fought(name, seed)]!++;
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
    // The front rank (all but the guns) stands 1.3 apart: its ends are that far from its middle, and no ball a unit farther.
    const end = ((mine.filter((e) => !e.rule.gun).length - 1) / 2) * 1.3;
    for (const e of mine) {
      expect(isMoving(e), `#${e.id} has arrived`).toBe(false);
      expect(Math.hypot(e.x - to.x, e.y - to.y)).toBeLessThan(end + 0.95);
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
        else {
          // At another while the enemy named stands within this shooter's reach.
          const me = b.elements[ev.shooter]!;
          if (!foe.out && !foe.fled && Math.hypot(me.x - foe.x, me.y - foe.y) <= reachAt(b, me, foe)) other++;
        }
      }
    });
    expect(at).toBeGreaterThan(5);
    // While the enemy named is in a ball's reach it fires at no other (out of its reach, or once it is out, at whom it can).
    expect(other).toBe(0);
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

describe('the diorama: the ground the page makes (ADR-1268)', () => {
  it.each(MAP_NAMES)('%s is the same for a seed, another for another, and each half the other turned about', (name) => {
    const land = landOf(name, 4);
    expect(land.w).toBe(FIELD_W);
    expect(land.d).toBe(FIELD_D);
    // Made again from nothing, not read back from what was kept.
    const again = makeCountry(name as MapKind, 4, true).land;
    expect(again).not.toBe(land);
    expect(again.kinds).toEqual(land.kinds);
    expect(again.ground).toEqual(land.ground);
    const other = landOf(name, 5);
    let differ = 0;
    for (let i = 0; i < land.kinds.length; i++) if (land.kinds[i] !== other.kinds[i]) differ++;
    expect(differ).toBeGreaterThan(land.kinds.length / 50);
    // Fair to the bit: a cell and the one opposite it through the middle are of one kind and one height.
    const n = land.kinds.length;
    for (let i = 0; i < n; i++) {
      expect(land.kinds[n - 1 - i]).toBe(land.kinds[i]);
      expect(land.ground[n - 1 - i]).toBeCloseTo(land.ground[i]!, 5);
    }
    // Country, not a lawn: woods, hills, a town, and ground no one crosses.
    const count = (kind: number): number => land.kinds.reduce((sum, k) => sum + (k === kind ? 1 : 0), 0);
    for (const kind of groundOfKind(name).filter((k) => k !== Terrain.grassland)) expect(count(kind), `cells of kind ${kind}`).toBeGreaterThan(20);
    if (name === 'meadow') {
      expect(count(Terrain.water)).toBeGreaterThan(200);
      expect(count(Terrain.crossing)).toBeGreaterThan(10);
      expect(land.bridges.length).toBe(2);
    }
  });
});

describe('the diorama: grenadiers, height, and a town held (ADR-1269)', () => {
  const HOLD: Plan = { defender: 0, attack: ATTACK_GROUPS.ridge!, reserve: RESERVE_GROUP };
  const first = (b: Battle, side: 0 | 1, unit: string) => b.elements.find((e) => e.side === side && e.rule.id === unit)!;

  it('rifles leave armour to the grenadiers: they fire at it only when set on it', () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, [{ unit: 'infantry', count: 2 }], 3);
    const rifle = first(b, 0, 'infantry');
    // A grenadier beside it.
    const grenadier = addElement(b, 0, 'anti_tank', rifle.x, rifle.y - 0.9);
    expect(grenadier.rule.model).toBe('grenadier');
    expect(grenadier.rule.gun).toBe(false);
    // A tank within the reach of both, and nothing else of the enemy near.
    const tank = addElement(b, 1, 'tank_light', rifle.x + 1.2, rifle.y - 0.45);
    for (const e of [rifle, grenadier]) expect(Math.hypot(e.x - tank.x, e.y - tank.y)).toBeLessThan(e.rule.range);
    expect(preys(rifle, tank)).toBe(false);
    expect(preys(grenadier, tank)).toBe(true);
    expect(preys(rifle, first(b, 1, 'infantry'))).toBe(true);
    // A grenadier's volley at it is many times a rifle's.
    expect(volley(b, grenadier, tank) * grenadier.rule.size).toBeGreaterThan(0);
    expect(volley(b, grenadier, tank) / grenadier.units).toBeGreaterThan((4 * volley(b, rifle, tank)) / rifle.units);
    const shots = new Map<number, number>();
    const watch = (events: BattleEvent[]): void => {
      for (const ev of events) if (ev.type === 'fire' && ev.target === tank.id) shots.set(ev.shooter, (shots.get(ev.shooter) ?? 0) + 1);
    };
    fight(b, 8, [], watch);
    expect(shots.get(grenadier.id) ?? 0).toBeGreaterThan(0);
    for (const e of living(b, 0)) if (e.rule.id === 'infantry') expect(shots.get(e.id) ?? 0).toBe(0);
    // Set on it, a rifle fires at it all the same.
    if (!tank.out) {
      orderAttack(b, [rifle.id], tank.id);
      fight(b, 8, [], watch);
      expect(shots.get(rifle.id) ?? 0).toBeGreaterThan(0);
    }
  });

  it('fire from higher ground tells more and carries farther; from lower, less', () => {
    const land = landOf('ridge');
    // The highest and the lowest ground a ball can stand on.
    let high = { x: 0, y: 0, h: -Infinity };
    let low = { x: 0, y: 0, h: Infinity };
    for (let y = -land.d / 2 + 1; y < land.d / 2; y += 0.5) {
      for (let x = -land.w / 2 + 1; x < land.w / 2; x += 0.5) {
        if (!canStand(land, unitRule('infantry'), x, y)) continue;
        const h = heightAt(land, x, y);
        if (h > high.h) high = { x, y, h };
        if (h < low.h) low = { x, y, h };
      }
    }
    expect(high.h - low.h).toBeGreaterThan(1);
    const b = newBattle(land, TAGS, [{ unit: 'infantry', count: 1 }], 3);
    const up = addElement(b, 0, 'infantry', high.x, high.y);
    const down = addElement(b, 1, 'infantry', low.x, low.y);
    expect(heightFire(b, up, down)).toBeGreaterThan(1);
    expect(heightFire(b, up, down)).toBeLessThanOrEqual(HEIGHT_FIRE_MAX);
    expect(heightFire(b, down, up)).toBeLessThan(1);
    expect(heightFire(b, down, up)).toBeGreaterThanOrEqual(HEIGHT_FIRE_MIN);
    expect(heightFire(b, up, up)).toBe(1);
    expect(reachAt(b, up, down)).toBeGreaterThan(up.rule.range);
    expect(reachAt(b, down, up)).toBe(down.rule.range);
    // The same two on the same kinds of ground: the one above does the other more harm than it takes, by the two factors.
    const there = { x: down.x, y: down.y };
    const cover = (e: typeof up, t: typeof up): number => volley(b, e, t) / heightFire(b, e, t);
    expect(volley(b, up, down) / cover(up, down)).toBeCloseTo(heightFire(b, up, there), 9);
  });

  it("a town held: its holder stands in prepared ground in full supply, the attacker's supply thins as it comes on", () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3, HOLD);
    expect(b.defender).toBe(0);
    expect(b.town).toEqual(land.town);
    expect(living(b, 1).length).toBe(ATTACK_GROUPS.ridge!.reduce((n, g) => n + g.count, 0));
    expect(living(b, 0).length).toBe(BATTLE_GROUP.reduce((n, g) => n + g.count, 0));
    expect(misplaced(b, land)).toEqual([]);
    // The holder forms up about its town, in its works; the attacker on its own line.
    const mine = living(b, 0);
    const mid = mine.reduce((sum, e) => sum + e.x, 0) / mine.length;
    expect(Math.abs(mid - land.town.x)).toBeLessThan(3);
    expect(mine.filter((e) => inWorks(b, e)).length).toBeGreaterThan(mine.length / 2);
    for (const e of living(b, 1)) expect(inWorks(b, e)).toBe(false);
    // A ball in the works takes a volley divided by them.
    const rifle = mine.find((e) => e.rule.id === 'infantry' && inWorks(b, e))!;
    const foe = first(b, 1, 'infantry');
    const inside = volley(b, foe, rifle);
    b.taken = true;
    expect(inWorks(b, rifle)).toBe(false);
    expect(volley(b, foe, rifle)).toBeCloseTo(inside * WORKS, 9);
    b.taken = false;
    // Supply: full at the start for both; the attacker's falls as it marches on the town, the holder's does not.
    fight(b, 1, []);
    expect(b.sides[0].supply).toBe(1);
    expect(b.sides[1].supply).toBeCloseTo(1, 1);
    const fresh = volley(b, foe, rifle);
    fight(b, 60, [1]);
    expect(b.sides[0].supply).toBe(1);
    expect(b.sides[1].supply).toBeLessThan(0.75);
    expect(b.sides[1].supply).toBeGreaterThanOrEqual(1 - ATTACK_SUPPLY_LOSS - 1e-9);
    // And its fire with it: 0.5 + 0.5 of its supply (the game's), all else the same.
    if (!foe.out && !rifle.out && !isMoving(rifle) && inWorks(b, rifle)) {
      const now = volley(b, foe, rifle) / (foe.units / foe.rule.size);
      expect(now).toBeLessThan(fresh);
    }
  });

  it('a town stood in alone by the attacker falls, and the battle is lost with it (ADR-1270)', () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, [{ unit: 'infantry', count: 2 }], 3, { defender: 0, attack: [{ unit: 'infantry', count: 2 }] });
    // The holder is sent off out of it, and an attacker set down in it.
    orderMove(b, living(b, 0).map((e) => e.id), land.deploy[0].x, land.deploy[0].y + 10);
    fight(b, 30, []);
    addElement(b, 1, 'infantry', land.town.x, land.town.y);
    const events: BattleEvent[] = [];
    for (let h = 0; h < TOWN_HOURS + 2 && !b.taken; h++) fight(b, 1, [], (evs) => events.push(...evs));
    expect(b.taken).toBe(true);
    expect(events.filter((e) => e.type === 'town')).toEqual([{ type: 'town', side: 1 }]);
    expect(b.over).toMatchObject({ winner: 1, reason: 'town' });
    expect(events.filter((e) => e.type === 'over')).toEqual([{ type: 'over', winner: 1, reason: 'town' }]);
    // Its holder leaves the field.
    expect(b.sides[0].broke).toBe(true);
    for (const e of living(b, 0)) expect(isMoving(e)).toBe(true);
  });

  it("a town's holder does not fall back from it, whatever is left of its org; the side come for it does (ADR-1270)", () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3, HOLD);
    b.sides[0].org = 0;
    fight(b, 5, []);
    expect(b.sides[0].org).toBeLessThan(RETREAT_ORG);
    expect(b.over).toBeNull();
    b.sides[1].org = 0;
    fight(b, 2, []);
    expect(b.over).toMatchObject({ winner: 0, reason: 'retreat' });
    // An attack that has died away, no shot fired for long, is given up: not before the first shot, nor while they fire.
    const s = newBattle(land, TAGS, BATTLE_GROUP, 3, HOLD);
    fight(s, STALL_HOURS + 10, []);
    expect(s.lastFire).toBe(-1);
    expect(s.over).toBeNull();
    s.lastFire = s.hour;
    fight(s, STALL_HOURS - 2, []);
    expect(s.over).toBeNull();
    fight(s, 4, []);
    expect(s.over).toMatchObject({ winner: 0, reason: 'retreat' });
    // A player's attack is the player's to end.
    const p = newBattle(land, TAGS, BATTLE_GROUP, 3, { defender: 1, attack: ATTACK_GROUPS.ridge! });
    expect(p.sides[0].ai).toBe(false);
    p.lastFire = 0;
    fight(p, STALL_HOURS + 10, []);
    expect(p.over).toBeNull();
    // A meeting of two like groups has no such end.
    const m = newBattle(land, TAGS, BATTLE_GROUP, 3);
    m.lastFire = 0;
    fight(m, STALL_HOURS + 10, []);
    expect(m.over).toBeNull();
    // The day's limit, between AIs: an attack that has not carried its town by then is given up; of two met, the one with fewer of its men left goes.
    const late = (plan: Plan, ai: boolean): Battle => {
      const t = newBattle(land, TAGS, BATTLE_GROUP, 3, plan);
      t.sides[0].ai = ai;
      t.hour = LIMIT_HOURS - 2;
      t.sides[0].men *= 0.9;
      fight(t, 1, []);
      expect(t.over).toBeNull();
      fight(t, 2, []);
      return t;
    };
    expect(late(HOLD, false).over).toMatchObject({ winner: 0, reason: 'retreat' });
    expect(late({ defender: 1, attack: ATTACK_GROUPS.ridge! }, false).over).toBeNull();
    expect(late({ defender: 1, attack: ATTACK_GROUPS.ridge! }, true).over).toMatchObject({ winner: 1, reason: 'retreat' });
    expect(late({}, true).over).toMatchObject({ winner: 1, reason: 'retreat' });
    expect(late({}, false).over).toBeNull();
  });

  it.each([1, 2, 3, 4])('between the AIs a town held is fought until the attacker breaks, the holder has no ball left or the town is lost: battle %i', (seed) => {
    const d = (seed % 2) as 0 | 1;
    const t = newBattle(landOf('ridge', seed), TAGS, BATTLE_GROUP, seed, { defender: d, attack: ATTACK_GROUPS.ridge!, reserve: RESERVE_GROUP });
    fight(t, LIMIT, [0, 1]);
    expect(t.over).not.toBeNull();
    if (t.over!.winner !== d) expect(['destroyed', 'town']).toContain(t.over!.reason);
    else expect(t.over!.reason).not.toBe('town');
  });

  it("a holder's reserve comes once, from the hour it may, at its own edge, and marches to the town", () => {
    const land = landOf('meadow');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3, { defender: 0, attack: ATTACK_GROUPS.meadow!, reserve: RESERVE_GROUP });
    const before = living(b, 0).length;
    const men = b.sides[0].men;
    expect(canReserve(b, 0)).toBe(false);
    expect(callReserve(b, 0)).toBe(0);
    // The attacker has none.
    expect(canReserve(b, 1)).toBe(false);
    fight(b, RESERVE_HOURS, []);
    expect(canReserve(b, 0)).toBe(true);
    const n = RESERVE_GROUP.reduce((sum, g) => sum + g.count, 0);
    expect(callReserve(b, 0)).toBe(n);
    expect(takeEvents(b).filter((e) => e.type === 'reserve')).toEqual([{ type: 'reserve', side: 0, count: n }]);
    expect(living(b, 0).length).toBe(before + n);
    expect(b.sides[0].men).toBeGreaterThan(men);
    const came = b.elements.slice(-n);
    for (const e of came) {
      expect(e.side).toBe(0);
      expect(e.x).toBeLessThan(-land.w / 2 + 4);
      expect(isMoving(e)).toBe(true);
    }
    expect(misplaced(b, land)).toEqual([]);
    expect(canReserve(b, 0)).toBe(false);
    expect(callReserve(b, 0)).toBe(0);
    fight(b, 60, []);
    for (const e of came) expect(Math.hypot(e.x - land.town.x, e.y - land.town.y)).toBeLessThan(8);
    expect(misplaced(b, land)).toEqual([]);
  });

  it('a move-attack halts to fire at what it comes on and goes on when it is gone; a march stops for nothing', () => {
    const land = landOf('ridge');
    const setUp = (): { b: Battle; rifle: Battle['elements'][number]; foe: Battle['elements'][number]; to: { x: number; y: number } } => {
      const b = newBattle(land, TAGS, [{ unit: 'infantry', count: 1 }], 3);
      const rifle = first(b, 0, 'infantry');
      // An enemy beside the way, within reach of it; the place ordered well past.
      const foe = addElement(b, 1, 'infantry', rifle.x + 5, rifle.y + 1.2);
      return { b, rifle, foe, to: { x: rifle.x + 10, y: rifle.y } };
    };
    // The march: on past the enemy, firing at nothing on the way.
    const m = setUp();
    expect(orderMove(m.b, [m.rifle.id], m.to.x, m.to.y)).toBe(1);
    let fired = 0;
    for (let h = 0; h < 40 && isMoving(m.rifle); h++) fight(m.b, 0.5, [], (evs) => (fired += evs.filter((e) => e.type === 'fire' && e.shooter === m.rifle.id).length));
    expect(fired).toBe(0);
    expect(Math.hypot(m.rifle.x - m.to.x, m.rifle.y - m.to.y)).toBeLessThan(0.6);
    // The move-attack: it halts short, where it bears, and fires.
    const a = setUp();
    expect(orderMove(a.b, [a.rifle.id], a.to.x, a.to.y, true)).toBe(1);
    let shots = 0;
    let halted = false;
    for (let h = 0; h < 40 && !a.foe.out && !a.rifle.out; h++) {
      fight(a.b, 0.5, [], (evs) => (shots += evs.filter((e) => e.type === 'fire' && e.shooter === a.rifle.id && e.target === a.foe.id).length));
      if (!isMoving(a.rifle) && a.rifle.x < a.to.x - 2) halted = true;
    }
    expect(halted).toBe(true);
    expect(shots).toBeGreaterThan(0);
    expect(a.rifle.march).not.toBeNull();
    // The enemy gone, it goes on to where it was sent.
    a.foe.out = true;
    fight(a.b, 30, []);
    expect(isMoving(a.rifle)).toBe(false);
    expect(Math.hypot(a.rifle.x - a.to.x, a.rifle.y - a.to.y)).toBeLessThan(0.6);
    expect(a.rifle.march).toBeNull();
  });

  it("God Mode's hand: a ball more for a side, on ground it can stand on, with its men", () => {
    const land = landOf('meadow');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3);
    const men = [b.sides[0].men, b.sides[1].men];
    const n = b.elements.length;
    // Into the river, onto a house, onto another ball: each is set down on the nearest free ground.
    let wet = { x: 0, y: 0 };
    for (let x = -10; x <= 10 && wet.x === 0; x += 0.25) if (kindAt(land, x, 4.5) === Terrain.water) wet = { x, y: 4.5 };
    const one = first(b, 0, 'infantry');
    const added = [addElement(b, 1, 'tank_light', wet.x, wet.y), addElement(b, 0, 'anti_tank', land.town.x, land.town.y), addElement(b, 1, 'artillery', one.x, one.y)];
    expect(b.elements.length).toBe(n + 3);
    added.forEach((e, k) => expect(e.id).toBe(n + k));
    expect(misplaced(b, land)).toEqual([]);
    expect(b.sides[0].men).toBeGreaterThan(men[0]!);
    expect(b.sides[1].men).toBeGreaterThan(men[1]!);
    expect(b.sides[0].arms.has('at')).toBe(true);
    // And they fight as the rest.
    fight(b, LIMIT, [0, 1]);
    expect(b.over).not.toBeNull();
  });
});

describe('the diorama: weather, a pursuit, a line drawn (ADR-1270)', () => {
  const first = (b: Battle, side: 0 | 1, unit: string): Battle['elements'][number] => b.elements.find((e) => e.side === side && e.rule.id === unit)!;

  it('clear weather changes nothing; fog and snow shorten what reaches far, and the height adds nothing past what is seen', () => {
    const land = landOf('ridge');
    expect(WEATHER.clear).toEqual({ sight: Infinity, pace: { foot: 1, motor: 1, tracked: 1 }, fire: {} });
    expect(newBattle(land, TAGS, BATTLE_GROUP, 3).weather).toBe('clear');
    const gun = unitRule('artillery');
    const rifle = unitRule('infantry');
    for (const weather of WEATHERS) {
      const b = newBattle(land, TAGS, BATTLE_GROUP, 3, { weather });
      const sight = WEATHER[weather].sight;
      expect(reachOf(b, gun)).toBe(Math.min(gun.range, sight));
      // A rifle sees as far as it fires in any weather.
      expect(reachOf(b, rifle)).toBe(rifle.range);
      // As they form up no one sees the other side: no one reaches it past what is seen (a gun does at what its side sees, ADR-1273).
      for (const e of living(b)) for (const t of living(b)) if (t.side !== e.side) expect(reachAt(b, e, t)).toBeLessThanOrEqual(sight);
    }
    expect(WEATHER.fog.sight).toBeLessThan(gun.range);
    expect(WEATHER.snow.sight).toBeLessThan(gun.range);
  });

  it('rain and snow slow a march by how the unit moves, heat those on foot; heat and rain take from the fire of some', () => {
    const land = landOf('ridge');
    const gone = (weather: (typeof WEATHERS)[number], unit: string): number => {
      const b = newBattle(land, TAGS, [{ unit, count: 1 }], 3, { weather });
      const e = first(b, 0, unit);
      const x = e.x;
      orderMove(b, [e.id], e.x + 12, e.y);
      fight(b, 4, []);
      expect(isMoving(e)).toBe(true);
      return Math.hypot(e.x - x, e.y - land.deploy[0].y) > 0 ? Math.abs(e.x - x) : 0;
    };
    for (const unit of ['infantry', 'tank_light']) {
      const clear = gone('clear', unit);
      expect(clear).toBeGreaterThan(1);
      for (const weather of WEATHERS) {
        const pace = WEATHER[weather].pace[unitRule(unit).mobility];
        const d = gone(weather, unit);
        if (pace === 1) expect(d, `${unit} in ${weather}`).toBeCloseTo(clear, 6);
        else expect(d, `${unit} in ${weather}`).toBeLessThan(clear * (pace + 0.12));
      }
    }
    expect(WEATHER.heat.pace.foot).toBeLessThan(1);
    expect(WEATHER.heat.pace.tracked).toBe(1);
    expect(WEATHER.rain.pace.tracked).toBeLessThan(WEATHER.rain.pace.foot);
    // A volley: all else the same, by the weather's figure for the shooter's arm.
    const weigh = (weather: (typeof WEATHERS)[number], unit: string): number => {
      const b = newBattle(land, TAGS, BATTLE_GROUP, 3, { weather });
      return volley(b, first(b, 0, unit), first(b, 1, 'infantry'));
    };
    expect(weigh('heat', 'infantry')).toBeCloseTo(weigh('clear', 'infantry') * WEATHER.heat.fire.infantry!, 9);
    expect(weigh('heat', 'tank_light')).toBeCloseTo(weigh('clear', 'tank_light'), 9);
    expect(weigh('rain', 'artillery')).toBeCloseTo(weigh('clear', 'artillery') * WEATHER.rain.fire.artillery!, 9);
    expect(weigh('fog', 'artillery')).toBeCloseTo(weigh('clear', 'artillery'), 9);
  });

  it.each(WEATHERS.filter((w) => w !== 'clear').flatMap((weather) => MAP_NAMES.map((map) => [weather, map] as const)))('in %s a battle between the AIs is fought to an end on %s', (weather, map) => {
    const land = landOf(map, 6);
    const b = newBattle(land, TAGS, BATTLE_GROUP, 6, { weather });
    fight(b, LIMIT, [0, 1]);
    expect(b.over).not.toBeNull();
    expect(misplaced(b, land)).toEqual([]);
  });

  it('a pursuit: the winner fires on and takes orders until the beaten are off the field or out; without one no shot is fired after the end', () => {
    const land = landOf('ridge');
    const ended = (): Battle => {
      const b = newBattle(land, TAGS, BATTLE_GROUP, 2);
      expect(canPursue(b)).toBe(false);
      expect(pursue(b)).toBe(false);
      fight(b, LIMIT, [0, 1]);
      takeEvents(b);
      return b;
    };
    // Left alone: the beaten leave, and nothing more is fired or lost.
    const calm = ended();
    const winner = calm.over!.winner;
    const loser = winner === 0 ? 1 : 0;
    const menAtEnd = calm.sides[loser].men;
    for (let h = 0; h < 300 && living(calm, loser).length > 0; h++) {
      thinkSide(calm, winner);
      stepBattle(calm, 1);
    }
    expect(takeEvents(calm).filter((e) => e.type === 'fire' || e.type === 'hit' || e.type === 'pursued')).toEqual([]);
    expect(calm.sides[loser].men).toBe(menAtEnd);
    expect(calm.pursued).toBeNull();
    // Run down: the same battle, and the winner goes after them.
    const b = ended();
    expect(print(b).split('|')[1]).toBe(`${b.over!.hour.toFixed(2)}`);
    const there = living(b, loser).length;
    expect(there).toBeGreaterThan(0);
    expect(canPursue(b)).toBe(true);
    expect(pursue(b)).toBe(true);
    expect(pursue(b)).toBe(false);
    const events: BattleEvent[] = [];
    for (let h = 0; h < 300 && b.pursuit; h++) {
      thinkSide(b, winner);
      thinkSide(b, loser);
      for (let k = 0; k < 20; k++) {
        stepBattle(b, 0.05);
        events.push(...takeEvents(b));
      }
    }
    expect(b.pursuit).toBe(false);
    expect(living(b, loser).length).toBe(0);
    const fires = events.filter((e): e is Extract<BattleEvent, { type: 'fire' }> => e.type === 'fire');
    expect(fires.length).toBeGreaterThan(0);
    // The beaten only run.
    for (const f of fires) expect(b.elements[f.shooter]!.side).toBe(winner);
    const outs = events.filter((e) => e.type === 'hit' && e.out).length;
    expect(events.filter((e) => e.type === 'pursued')).toEqual([{ type: 'pursued', out: outs, fled: b.elements.filter((e) => e.side === loser && e.fled).length, men: b.pursued!.men }]);
    // What it cost them: the men the beaten lost after the end.
    expect(b.pursued!.men).toBeGreaterThan(0);
    expect(b.pursued!.men).toBeCloseTo(menAtEnd - b.sides[loser].men, 6);
    expect(b.pursued!.out + b.pursued!.fled).toBe(b.elements.filter((e) => e.side === loser && (e.fled || e.out)).length - calm.elements.filter((e) => e.side === loser && e.out).length);
    expect(b.sides[loser].men).toBeLessThanOrEqual(menAtEnd);
    expect(b.over!.winner).toBe(winner);
    expect(canPursue(b)).toBe(false);
    // Called off: it is over at once, and the winner stands.
    const c = ended();
    pursue(c);
    thinkSide(c, winner);
    stepBattle(c, 2);
    endPursuit(c);
    expect(c.pursuit).toBe(false);
    expect(takeEvents(c).filter((e) => e.type === 'pursued').length).toBe(1);
    for (const e of living(c, winner)) expect(isMoving(e)).toBe(false);
  });

  it('a line drawn on the ground: its balls from its left end to its right, facing the way that puts them so, in more ranks where it is short', () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 5);
    const ids = living(b, 0).map((e) => e.id);
    const at = { x: land.deploy[0].x + 3, y: 0 };
    // From north to south: its left is north, so it faces east, the guns behind to the west.
    const wide = lineSlots(b, ids, at.x, at.y - 9, at.x, at.y + 9);
    expect(wide.map((p) => p.id).sort((p, q) => p - q)).toEqual(ids);
    const gun = (p: { id: number }): boolean => b.elements[p.id]!.rule.gun;
    const front = wide.filter((p) => !gun(p));
    for (const p of front) expect(Math.abs(p.x - at.x)).toBeLessThan(0.6);
    for (const p of wide.filter(gun)) expect(p.x).toBeLessThan(at.x - 0.8);
    expect(Math.max(...front.map((p) => p.y)) - Math.min(...front.map((p) => p.y))).toBeLessThanOrEqual(18 + 0.6);
    expect(Math.max(...front.map((p) => p.y)) - Math.min(...front.map((p) => p.y))).toBeGreaterThan(12);
    // Each to the file nearest where it stands across the line: no two cross.
    const byNow = [...front].sort((p, q) => b.elements[p.id]!.y - b.elements[q.id]!.y);
    for (let k = 1; k < byNow.length; k++) expect(byNow[k]!.y).toBeGreaterThan(byNow[k - 1]!.y - 0.6);
    // Drawn the other way it faces west.
    const back = lineSlots(b, ids, at.x, at.y + 9, at.x, at.y - 9);
    for (const p of back.filter(gun)) expect(p.x).toBeGreaterThan(at.x + 0.8);
    // Drawn short: no wider than drawn, and deeper for it.
    const short = lineSlots(b, ids, at.x, at.y - 2, at.x, at.y + 2).filter((p) => !gun(p));
    expect(Math.max(...short.map((p) => p.y)) - Math.min(...short.map((p) => p.y))).toBeLessThanOrEqual(4 + 0.6);
    expect(new Set(short.map((p) => Math.round(p.x * 2))).size).toBeGreaterThan(2);
    for (const p of short) for (const q of short) if (p.id < q.id) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.6);
    expect(lineSlots(b, ids, at.x, at.y, at.x, at.y)).toEqual([]);
    // And they go there.
    expect(orderLine(b, ids, at.x, at.y - 9, at.x, at.y + 9)).toBe(ids.length);
    fight(b, 40, []);
    for (const p of wide) {
      const e = b.elements[p.id]!;
      expect(isMoving(e)).toBe(false);
      expect(Math.hypot(e.x - p.x, e.y - p.y)).toBeLessThan(0.5);
    }
    expect(misplaced(b, land)).toEqual([]);
  });
});

describe('the diorama: what the AI does with a side spread out (ADR-1271)', () => {
  it("one left behind when its side's middle has come up to the enemy is sent on to it", () => {
    const land = landOf('meadow', 3);
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3);
    b.sides[0].ai = true;
    const mine = living(b, 0);
    const foes = living(b, 1);
    const fx = foes.reduce((s, e) => s + e.x, 0) / foes.length;
    const cx = mine.reduce((s, e) => s + e.x, 0) / mine.length;
    // The side's middle up to within 3 of the enemy's, one rifle of it still where it began.
    const behind = mine.find((e) => e.rule.id === 'infantry')!;
    for (const e of mine) if (e !== behind) e.x += ((fx - 3 - cx) * mine.length) / (mine.length - 1);
    expect(Math.min(...foes.map((f) => Math.hypot(f.x - behind.x, f.y - behind.y)))).toBeGreaterThan(9);
    expect(isMoving(behind)).toBe(false);
    thinkSide(b, 0);
    expect(isMoving(behind)).toBe(true);
    const from = Math.hypot(fx - behind.x, 0);
    fight(b, 6, []);
    expect(Math.hypot(fx - behind.x, 0)).toBeLessThan(from - 1);
  });

  it('a line drawn sets the way its balls face when they come to it; a plain march does not', () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 5);
    const ids = living(b, 0).map((e) => e.id);
    const at = { x: land.deploy[0].x + 3, y: 0 };
    // Drawn from south to north its left is south: it faces west, away from the enemy it would else turn to.
    expect(orderLine(b, ids, at.x, at.y + 9, at.x, at.y - 9)).toBe(ids.length);
    for (const id of ids) expect(Math.abs(Math.abs(b.elements[id]!.face!) - Math.PI)).toBeLessThan(1e-9);
    fight(b, 40, []);
    for (const id of ids) {
      const e = b.elements[id]!;
      expect(isMoving(e)).toBe(false);
      expect(Math.cos(e.heading)).toBeLessThan(-0.999);
      expect(e.face).toBeNull();
    }
    // The same line drawn again where they stand: no march, and they turn about on the spot.
    orderLine(b, ids, at.x, at.y - 9, at.x, at.y + 9);
    fight(b, 40, []);
    for (const id of ids) expect(Math.cos(b.elements[id]!.heading)).toBeGreaterThan(0.999);
    // A move-attack that halted on its way (as to fire) and goes on still faces as the line does when it is there.
    expect(orderLine(b, ids, at.x + 3, at.y + 9, at.x + 3, at.y - 9, true)).toBe(ids.length);
    fight(b, 1, []);
    const halted = b.elements[ids[0]!]!;
    expect(isMoving(halted)).toBe(true);
    halted.path = [];
    halted.goal = null;
    fight(b, 1, []);
    expect(isMoving(halted)).toBe(true);
    fight(b, 40, []);
    for (const id of ids) {
      expect(isMoving(b.elements[id]!)).toBe(false);
      expect(Math.cos(b.elements[id]!.heading)).toBeLessThan(-0.999);
    }
    // A march has no facing of its own.
    orderMove(b, ids, at.x + 2, at.y);
    for (const id of ids) expect(b.elements[id]!.face).toBeNull();
  });

  it('by night no one fires farther than the night lets it see, in any weather', () => {
    const land = landOf('ridge');
    const day = newBattle(land, TAGS, BATTLE_GROUP, 3);
    const night = newBattle(land, TAGS, BATTLE_GROUP, 3, { night: true });
    const fog = newBattle(land, TAGS, BATTLE_GROUP, 3, { night: true, weather: 'fog' });
    const gun = unitRule('artillery');
    const rifle = unitRule('infantry');
    expect(reachOf(day, gun)).toBe(gun.range);
    expect(reachOf(night, gun)).toBe(NIGHT_SIGHT);
    expect(reachOf(night, rifle)).toBe(Math.min(rifle.range, NIGHT_SIGHT));
    expect(reachOf(fog, gun)).toBe(Math.min(NIGHT_SIGHT, WEATHER.fog.sight));
    const e = night.elements.find((x) => x.rule.gun)!;
    // At what none of its side sees (the enemy, across the field); at what one does, as far as it carries (ADR-1273).
    for (const t of living(night, 1)) expect(reachAt(night, e, t)).toBeLessThanOrEqual(NIGHT_SIGHT);
    expect(isNight(22)).toBe(true);
    expect(isNight(3)).toBe(true);
    expect(isNight(5)).toBe(false);
    expect(isNight(14)).toBe(false);
    // And a battle by night is fought to an end.
    night.sides[0].ai = true;
    fight(night, LIMIT, [0, 1]);
    expect(night.over).not.toBeNull();
  });

  it('a side that gives the battle up falls back at the hour, a town it held lost with it; the result says what it cost', () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3);
    expect(resultOf(b)).toBeNull();
    expect(concede(b, 0)).toBe(true);
    expect(concede(b, 1)).toBe(false);
    fight(b, 2, []);
    expect(b.over).toMatchObject({ winner: 1, reason: 'retreat' });
    expect(b.sides[0].broke).toBe(true);
    expect(living(b, 0).every((e) => isMoving(e) || e.fled)).toBe(true);
    const r = resultOf(b)!;
    expect(r).toMatchObject({ winner: 1, reason: 'retreat', townLost: false, pursued: null });
    expect(r.sides[0]!.tag).toBe('FRA');
    expect(r.sides[0]!.units.reduce((n, u) => n + u.fielded, 0)).toBe(living(b, 0).length + b.elements.filter((e) => e.side === 0 && (e.out || e.fled)).length);
    expect(r.sides[0]!.units.map((u) => u.unit)).toEqual([...new Set(BATTLE_GROUP.map((g) => g.unit))]);
    expect(r.sides[0]!.men).toBe(r.sides[0]!.menStart);
    expect(concede(b, 1)).toBe(false);
    // A town's holder: the town goes with it.
    const t = newBattle(land, TAGS, BATTLE_GROUP, 3, { defender: 0, attack: ATTACK_GROUPS.ridge!, reserve: RESERVE_GROUP });
    concede(t, 0);
    fight(t, 2, []);
    expect(t.over).toMatchObject({ winner: 1, reason: 'town' });
    expect(resultOf(t)!.townLost).toBe(true);
    // And a battle fought out counts its knocked out.
    const f = newBattle(land, TAGS, BATTLE_GROUP, 3);
    f.sides[0].ai = true;
    fight(f, LIMIT, [0, 1]);
    const fr = resultOf(f)!;
    for (const s of [0, 1] as const) {
      expect(fr.sides[s]!.units.reduce((n, u) => n + u.out, 0)).toBe(f.elements.filter((e) => e.side === s && e.out).length);
      expect(fr.sides[s]!.men).toBeLessThanOrEqual(fr.sides[s]!.menStart);
    }
    expect(fr.hours).toBe(f.over!.hour);
  });

  it("a town's holder sends guns up to a height in its prepared ground where there is one, and no one out of that ground", () => {
    let went = 0;
    for (const map of MAP_NAMES) {
      for (const seed of [1, 2, 3, 4]) {
        const land = landOf(map, seed);
        const b = newBattle(land, TAGS, BATTLE_GROUP, seed, { defender: 1, attack: ATTACK_GROUPS[map]!, reserve: RESERVE_GROUP });
        b.sides[0].ai = true;
        const before = new Map(living(b, 1).map((e) => [e.id, heightAt(land, e.x, e.y)]));
        thinkSide(b, 1);
        for (const e of living(b, 1)) {
          if (!e.goal) continue;
          went++;
          expect(e.rule.arm === 'armour').toBe(false);
          expect(heightAt(land, e.goal.x, e.goal.y)).toBeGreaterThan(before.get(e.id)! + 0.3);
          expect(Math.hypot(e.goal.x - b.town!.x, e.goal.y - b.town!.y)).toBeLessThanOrEqual(WORKS_REACH + 0.5);
        }
        // Most of it waits in the town.
        expect(living(b, 1).filter((e) => !e.goal).length).toBeGreaterThanOrEqual(8);
      }
    }
    expect(went).toBeGreaterThan(0);
  });
});

describe('the diorama: the country a battle\'s place makes (ADR-1272)', () => {
  /** The way of a unit from where the west forms up to a place, walked by quarter units: the kinds of ground under it. */
  const wayKinds = (land: Land, unit: string, x: number, y: number): Set<number> | null => {
    const rule = unitRule(unit);
    const from = land.deploy[0];
    const way = routeTo(land, rule, from, reachFrom(land, rule, from.x, from.y), x, y);
    if (!way) return null;
    const kinds = new Set<number>();
    let at = from;
    for (const p of way) {
      const steps = Math.max(1, Math.ceil(Math.hypot(p.x - at.x, p.y - at.y) / 0.25));
      for (let k = 1; k <= steps; k++) kinds.add(kindAt(land, at.x + ((p.x - at.x) * k) / steps, at.y + ((p.y - at.y) * k) / steps));
      at = p;
    }
    return kinds;
  };
  const share = (land: Land, kind: number): number => land.kinds.reduce((sum, k) => sum + (k === kind ? 1 : 0), 0) / land.kinds.length;

  it('every terrain of the game has a field, its own or the nearest that is built, and says which', () => {
    expect(SPEC_TERRAINS.length).toBe(12);
    for (const terrain of SPEC_TERRAINS) for (const river of [false, true]) expect(MAP_NAMES).toContain(fieldOf({ terrain, river }).map);
    const own = { climate: null, battle: 'meeting' };
    expect(fieldOf({ terrain: 'forest' })).toEqual({ map: 'forest', exact: true, ...own });
    expect(fieldOf({ terrain: 'mountains' })).toEqual({ map: 'pass', exact: true, ...own });
    expect(fieldOf({ terrain: 'urban' })).toEqual({ map: 'city', exact: true, ...own });
    expect(fieldOf({ terrain: 'hills' })).toEqual({ map: 'ridge', exact: true, ...own });
    expect(fieldOf({ terrain: 'plains', river: true })).toEqual({ map: 'meadow', exact: true, ...own });
    // What stands there, its climate, what the player does (ADR-1274): a city anywhere is the city, and not that ground's own.
    expect(fieldOf({ terrain: 'forest', town: 'city' })).toEqual({ map: 'city', exact: false, ...own });
    expect(fieldOf({ terrain: 'urban', town: 'village' })).toEqual({ map: 'ridge', exact: false, ...own });
    expect(fieldOf({ terrain: 'forest', town: 'none' })).toEqual({ map: 'forest', exact: false, ...own });
    expect(fieldOf({ terrain: 'forest', climate: 'cold', stance: 'defend' })).toEqual({ map: 'forest', exact: true, climate: 'cold', battle: 'defend' });
    expect(fieldOf({ terrain: 'marsh' })).toEqual({ map: 'marsh', exact: true, ...own });
    // A terrain brings its climate where the place names none, whatever field it is fought on.
    expect(fieldOf({ terrain: 'desert' })).toEqual({ map: 'desert', exact: true, climate: 'dry', battle: 'meeting' });
    expect(fieldOf({ terrain: 'tundra' })).toEqual({ map: 'tundra', exact: true, climate: 'cold', battle: 'meeting' });
    expect(fieldOf({ terrain: 'desert', town: 'city' })).toEqual({ map: 'city', exact: false, climate: 'dry', battle: 'meeting' });
    expect(fieldOf({ terrain: 'tundra', town: 'city' })).toEqual({ map: 'city', exact: false, climate: 'cold', battle: 'meeting' });
    expect(fieldOf({ terrain: 'tundra', climate: 'temperate' }).climate).toBe('temperate');
    // Not made yet: fought on a stand-in, which the field owns up to.
    expect(fieldOf({ terrain: 'ice' })).toEqual({ map: 'tundra', exact: false, climate: 'cold', battle: 'meeting' });
    // A landing (ADR-1275): the coast, someone attacking; plains' own, a stand-in for the rest.
    expect(fieldOf({ terrain: 'plains', landing: true })).toEqual({ map: 'coast', exact: true, climate: null, battle: 'attack' });
    expect(fieldOf({ terrain: 'forest', landing: true, stance: 'defend' })).toEqual({ map: 'coast', exact: false, climate: null, battle: 'defend' });
    expect(fieldOf({ terrain: 'hills', landing: true }).exact).toBe(false);
    expect(fieldOf({ terrain: 'plains', landing: true, town: 'city' }).exact).toBe(false);
    expect(fieldOf({ terrain: 'forest', river: true })).toEqual({ map: 'forest', exact: false, ...own });
    expect(() => fieldOf({ terrain: 'jungle' })).toThrow();
    // An attack is sized for each kind.
    for (const map of MAP_NAMES) expect(ATTACK_GROUPS[map], map).toBeDefined();
  });

  it('a forest is woodland from edge to edge, with a way through it for a tank', () => {
    for (const seed of [1, 2, 3]) {
      const land = landOf('forest', seed);
      expect(share(land, Terrain.forest)).toBeGreaterThan(0.5);
      expect(share(landOf('ridge', seed), Terrain.forest)).toBeLessThan(0.3);
      const east = land.deploy[1];
      expect(wayKinds(land, 'tank_light', east.x, east.y), `seed ${seed}`).not.toBeNull();
    }
  });

  it('a mountain pass is a wall of mountains across the field, and a tank goes through a pass and not over the wall', () => {
    for (const seed of [1, 2, 3]) {
      const land = landOf('pass', seed);
      // Along the field's middle line from north to south: mountains but for the two passes.
      let wall = 0;
      let open = 0;
      for (let y = -FIELD_D / 2 + 0.5; y < FIELD_D / 2; y += 0.5) {
        let rock = false;
        for (let x = -6; x <= 6; x += 0.25) if (kindAt(land, x, y) === Terrain.mountains) rock = true;
        if (rock) wall++;
        else open++;
      }
      expect(wall, `seed ${seed}: rows of the wall`).toBeGreaterThan(50);
      // Its crags are cliff: no one stands on the wall's top, on foot or on tracks.
      let top = { x: 0, y: 0, h: 0 };
      for (let x = -6; x <= 6; x += 0.25) if (heightAt(land, x, 0) > top.h) top = { x, y: 0, h: heightAt(land, x, 0) };
      expect(top.h).toBeGreaterThan(3);
      for (const unit of UNITS) expect(canStand(land, unitRule(unit), top.x, top.y), `seed ${seed}: ${unit} on the top`).toBe(false);
      expect(open, `seed ${seed}: rows of the passes`).toBeGreaterThan(3);
      // A tank's way to the other side crosses the middle in a pass (they are 9 north and south of it), on low ground.
      const rule = unitRule('tank_light');
      const from = land.deploy[0];
      const east = land.deploy[1];
      const way = routeTo(land, rule, from, reachFrom(land, rule, from.x, from.y), east.x, east.y);
      expect(way).not.toBeNull();
      let at = from;
      let crossed = 0;
      for (const p of way!) {
        if (at.x < 0 !== p.x < 0) {
          const y = at.y + ((p.y - at.y) * (0 - at.x)) / (p.x - at.x);
          crossed++;
          expect(Math.abs(Math.abs(y) - 9), `seed ${seed}: crossing at ${y.toFixed(1)}`).toBeLessThan(2.5);
          expect(heightAt(land, 0, y)).toBeLessThan(1.9);
        }
        at = p;
      }
      expect(crossed).toBe(1);
    }
  });

  it('a city stands across the middle of the field: streets a tank and a gun pass, its middle the town', () => {
    for (const seed of [1, 2, 3]) {
      const land = landOf('city', seed);
      expect(share(land, Terrain.urban)).toBeGreaterThan(3 * share(landOf('ridge', seed), Terrain.urban));
      expect(Math.hypot(land.town.x, land.town.y)).toBeLessThan(7);
      for (const unit of ['tank_light', 'artillery']) {
        const kinds = wayKinds(land, unit, 0, 0);
        expect(kinds, `seed ${seed}: ${unit} to the avenue`).not.toBeNull();
        expect(kinds!.has(Terrain.urban)).toBe(true);
        expect(wayKinds(land, unit, land.town.x, land.town.y), `seed ${seed}: ${unit} to the town`).not.toBeNull();
      }
    }
  });
});

describe('the diorama: guns laid by what is seen, and auto-battle by the ball (ADR-1273)', () => {
  it('in fog a gun reaches its whole range at what one of its side sees, and no farther than sight at what none does; no other arm past sight', () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3, { weather: 'fog' });
    const sight = WEATHER.fog.sight;
    const gun = living(b, 0).find((e) => e.rule.gun)!;
    const tank = living(b, 0).find((e) => e.rule.arm === 'armour')!;
    const scout = living(b, 0).find((e) => e.rule.arm === 'infantry')!;
    const foe = living(b, 1)[0]!;
    expect(gun.rule.range).toBeGreaterThan(sight);
    // The enemy out of everyone's sight, 6 from the gun and the tank.
    foe.x = gun.x + 6;
    foe.y = gun.y;
    tank.x = gun.x;
    tank.y = gun.y + 1;
    for (const e of living(b, 0)) if (e !== gun && e !== tank) e.x = gun.x - 8;
    expect(spotted(b, 0, foe)).toBe(false);
    expect(reachAt(b, gun, foe)).toBe(sight);
    // A rifle comes up to within sight of it: the gun bears, the tank still does not.
    scout.x = foe.x - 2;
    scout.y = foe.y;
    expect(spotted(b, 0, foe)).toBe(true);
    expect(reachAt(b, gun, foe)).toBeGreaterThanOrEqual(gun.rule.range);
    expect(reachAt(b, gun, foe)).toBeGreaterThanOrEqual(6);
    for (const e of living(b, 0)) if (!e.rule.gun) expect(reachAt(b, e, foe)).toBeLessThanOrEqual(sight);
    // One knocked out sees nothing.
    scout.out = true;
    expect(reachAt(b, gun, foe)).toBe(sight);
    // In clear weather all is seen.
    expect(spotted(newBattle(land, TAGS, BATTLE_GROUP, 3), 0, foe)).toBe(true);
  });

  it('the AI leaves alone a ball the player has ordered, orders the rest, and takes it up again when it is handed back', () => {
    const land = landOf('ridge');
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3);
    b.sides[0].ai = true;
    expect(aiAlone(b, 0)).toBe(true);
    const mine = living(b, 0);
    const kept = mine[0]!;
    expect(kept.own).toBe(false);
    takeOver(b, [kept.id]);
    orderHold(b, [kept.id]);
    expect(aiAlone(b, 0)).toBe(false);
    const at = { x: kept.x, y: kept.y };
    const from = mine.map((e) => ({ x: e.x, y: e.y }));
    fight(b, 12, [0, 1]);
    expect(Math.hypot(kept.x - at.x, kept.y - at.y)).toBeLessThan(0.3);
    expect(isMoving(kept)).toBe(false);
    // The others have gone on with the side.
    const moved = mine.filter((e, k) => e !== kept && Math.hypot(e.x - from[k]!.x, e.y - from[k]!.y) > 2).length;
    expect(moved).toBeGreaterThan(mine.length / 2);
    // A march of the player's is not taken from it by the AI's next thought.
    orderMove(b, [kept.id], kept.x, kept.y + 6, true);
    const goal = { ...kept.march! };
    thinkSide(b, 0);
    expect(kept.march).toEqual(goal);
    // Handed back, it is the AI's again.
    handBack(b, [kept.id]);
    expect(aiAlone(b, 0)).toBe(true);
    fight(b, 12, [0, 1]);
    expect(Math.hypot(kept.x - at.x, kept.y - at.y)).toBeGreaterThan(2);
    // Half a side kept where it formed up: the AI's half goes on without it, and does not wait on its side's old middle.
    const h = newBattle(land, TAGS, BATTLE_GROUP, 3);
    h.sides[0].ai = true;
    const keep = living(h, 0).filter((_, k) => k % 2 === 0).map((e) => e.id);
    takeOver(h, keep);
    orderHold(h, keep);
    const start = living(h, 0)[1]!.x;
    fight(h, 120, [0]);
    for (const e of living(h, 0)) if (!e.own) expect(e.x - start, `ball ${e.id}`).toBeGreaterThan(20);
    // With every ball in hand the AI gives no order at all.
    const c = newBattle(land, TAGS, BATTLE_GROUP, 3);
    c.sides[0].ai = true;
    takeOver(c, living(c, 0).map((e) => e.id));
    thinkSide(c, 0);
    expect(living(c, 0).some((e) => isMoving(e))).toBe(false);
  });

  it('an attack the player has a hand in is not given up for it by the AI\'s rule', () => {
    const land = landOf('ridge');
    const plan: Plan = { defender: 1, attack: ATTACK_GROUPS.ridge!, reserve: RESERVE_GROUP };
    const b = newBattle(land, TAGS, BATTLE_GROUP, 3, plan);
    b.sides[0].ai = true;
    // Every ball of the attack held by the player where it formed up: no shot is ever fired.
    takeOver(b, living(b, 0).map((e) => e.id));
    orderHold(b, living(b, 0).map((e) => e.id));
    b.lastFire = 0;
    fight(b, STALL_HOURS + 20, [0, 1]);
    expect(b.over).toBeNull();
    // Handed back and still idle that long, the AI's attack is given up as before.
    const c = newBattle(land, TAGS, BATTLE_GROUP, 3, plan);
    c.sides[0].ai = true;
    c.lastFire = 0;
    fight(c, STALL_HOURS + 20, []);
    expect(c.over?.winner).toBe(1);
  });
});

describe('the diorama: dry, cold and wet country (ADR-1274)', () => {
  const share = (land: Land, kind: number): number => land.kinds.reduce((sum, k) => sum + (k === kind ? 1 : 0), 0) / land.kinds.length;

  it('desert and tundra are the game\'s own ground: its costs to cross, its cover', () => {
    const rifle = unitRule('infantry');
    const tank = unitRule('tank_light');
    expect(TERRAIN[Terrain.desert]!.moveCost).toEqual({ foot: 1.2, motor: 1.3, tracked: 1.3 });
    expect(TERRAIN[Terrain.tundra]!.moveCost).toEqual({ foot: 1.4, motor: 1.6, tracked: 1.6 });
    expect(TERRAIN[Terrain.tundra]!.defense).toBe(1.05);
    for (const rule of [rifle, tank]) {
      expect(enterHours(rule, Terrain.desert)).toBeGreaterThan(enterHours(rule, Terrain.plains));
      expect(enterHours(rule, Terrain.tundra)).toBeGreaterThan(enterHours(rule, Terrain.desert));
      expect(enterHours(rule, Terrain.marsh)).toBeGreaterThan(enterHours(rule, Terrain.tundra));
    }
  });

  it('a desert is sand with no wood, a tundra a cold heath, a fen a third bog with a dry way through; each has its climate', () => {
    for (const seed of [1, 2, 3]) {
      const desert = landOf('desert', seed);
      expect(share(desert, Terrain.desert)).toBeGreaterThan(0.6);
      expect(share(desert, Terrain.forest)).toBe(0);
      expect(share(desert, Terrain.grassland)).toBe(0);
      expect(desert.trees.every((t) => t.kind === 'palm' || t.kind === 'bush')).toBe(true);
      expect(desert.trees.some((t) => t.kind === 'palm')).toBe(true);
      const tundra = landOf('tundra', seed);
      expect(share(tundra, Terrain.tundra)).toBeGreaterThan(0.6);
      expect(tundra.trees.some((t) => t.kind === 'oak')).toBe(false);
      const fen = landOf('marsh', seed);
      expect(share(fen, Terrain.marsh)).toBeGreaterThan(0.15);
      expect(share(fen, Terrain.marsh)).toBeGreaterThan(4 * share(landOf('ridge', seed), Terrain.marsh));
      // A tank gets to the other side, and not by the bog where there is a way round.
      const rule = unitRule('tank_light');
      const from = fen.deploy[0];
      const way = routeTo(fen, rule, from, reachFrom(fen, rule, from.x, from.y), fen.deploy[1].x, fen.deploy[1].y);
      expect(way, `seed ${seed}`).not.toBeNull();
    }
    const climates = Object.fromEntries(MAP_KINDS.map((k) => [k, makeCountry(k, 1).climate]));
    expect(climates).toEqual({ meadow: 'temperate', ridge: 'temperate', forest: 'temperate', pass: 'temperate', city: 'temperate', desert: 'dry', tundra: 'cold', marsh: 'temperate' });
  });
});

describe('the diorama: a landing on a coast (ADR-1275)', () => {
  it('a climate has its weather: no snow or fog in the dry, no heat or rain in the cold', () => {
    for (const w of WEATHERS) {
      expect(inClimate(w, 'temperate')).toBe(w);
      expect(['clear', 'heat']).toContain(inClimate(w, 'dry'));
      expect(['clear', 'fog', 'snow']).toContain(inClimate(w, 'cold'));
    }
    expect(inClimate('snow', 'dry')).toBe('heat');
    expect(inClimate('heat', 'cold')).toBe('clear');
    expect(inClimate('rain', 'cold')).toBe('snow');
  });

  it('the coast is a set piece: named, and not among the kinds a seed picks or a fair fight is measured on', () => {
    expect(SET_PIECES).toEqual(['coast']);
    expect(MAP_NAMES).not.toContain('coast');
    expect(ALL_MAPS).toEqual([...MAP_NAMES, 'coast']);
    expect(isMap('coast')).toBe(true);
    for (let seed = 0; seed < 40; seed++) expect(mapOfSeed(seed)).not.toBe('coast');
    expect(landingOf('coast', 1)).toBe(0);
    expect(landingOf('coast', 0)).toBe(1);
    expect(landingOf('coast', null)).toBeNull();
    expect(landingOf('ridge', 1)).toBeNull();
  });

  it('the sea is at the west\'s back and nowhere else; turned, it is the same country half about', () => {
    for (const seed of [1, 2, 3]) {
      const land = landOf('coast', seed);
      const turned = landOf('coast', seed, true);
      const n = land.kinds.length;
      let west = 0;
      let rest = 0;
      for (let at = 0; at < n; at++) {
        const x = land.x0 + (at % land.cols) * land.cell;
        const wet = land.kinds[at] === Terrain.water || land.kinds[at] === Terrain.crossing;
        if (x < -28 && wet) west++;
        if (x > -22 && wet) rest++;
        expect(turned.kinds[n - 1 - at]).toBe(land.kinds[at]);
        expect(turned.ground[n - 1 - at]).toBe(land.ground[at]);
      }
      // The western strip is the sea, top to bottom; no water inland (the coast has no pond).
      expect(west).toBeGreaterThan(0.9 * land.rows * Math.round(2 / land.cell));
      expect(rest).toBe(0);
      // Nothing grows or stands on the beach or in the water; the barges are at the shore.
      for (const t of land.trees) expect(inland(t.x, t.y), `tree at ${t.x}`).toBeGreaterThan(3);
      const country = makeCountry('coast', seed);
      const barges = country.props.filter((p) => p.model === 'barge');
      expect(barges).toHaveLength(5);
      for (const p of barges) expect(Math.abs(inland(p.x, p.z))).toBeLessThan(1);
      for (const p of makeCountry('coast', seed, false, true).props.filter((q) => q.model === 'barge')) expect(p.x).toBeGreaterThan(20);
      // Both sides form up on dry ground, and the one from the beach has a way to the town it comes for.
      for (const unit of UNITS) {
        const rule = unitRule(unit);
        const from = land.deploy[0];
        expect(canStand(land, rule, from.x, from.y), unit).toBe(true);
        expect(routeTo(land, rule, from, reachFrom(land, rule, from.x, from.y), -land.town.x, -land.town.y), `${unit} seed ${seed}`).not.toBeNull();
      }
    }
    // A fair kind takes no notice of being turned.
    expect(makeCountry('ridge', 1, false, true)).toBe(makeCountry('ridge', 1));
  });

  it('a landing fires as half its org when it comes ashore (the game\'s figure), and as all of it in time', () => {
    expect(LANDING_ORG).toBe(GAME_LANDING_ORG);
    const plan = { defender: 1 as const, attack: ATTACK_GROUPS.coast!, reserve: RESERVE_GROUP };
    const b = newBattle(landOf('coast', 1), ['FRA', 'GER'], BATTLE_GROUP, 1, { ...plan, landing: landingOf('coast', 1) });
    expect(b.landing).toBe(0);
    expect(ashore(b, 0)).toBe(LANDING_ORG);
    expect(ashore(b, 1)).toBe(1);
    b.hour = LANDING_HOURS / 2;
    expect(ashore(b, 0)).toBeCloseTo((1 + LANDING_ORG) / 2, 9);
    b.hour = LANDING_HOURS * 3;
    expect(ashore(b, 0)).toBe(1);
    // Its fire is the less by that: the same volley at the same target, with the landing and without.
    const plain = newBattle(landOf('coast', 1), ['FRA', 'GER'], BATTLE_GROUP, 1, plan);
    const pair = (x: Battle): [Battle['elements'][number], Battle['elements'][number]] => [living(x, 0).find((e) => e.rule.id === 'infantry')!, living(x, 1).find((e) => e.rule.id === 'infantry')!];
    b.hour = 0;
    const [mine, theirs] = pair(b);
    const [mineP, theirsP] = pair(plain);
    expect(volley(b, mine, theirs)).toBeLessThan(volley(plain, mineP, theirsP));
    expect(volley(b, mine, theirs) / volley(plain, mineP, theirsP)).toBeCloseTo((ORG_FIRE + (1 - ORG_FIRE) * LANDING_ORG) / 1, 9);
    expect(volley(b, theirs, mine)).toBe(volley(plain, theirsP, mineP));
    // No landing where no one holds, and none on a field that is no coast.
    expect(newBattle(landOf('coast', 1), ['FRA', 'GER'], BATTLE_GROUP, 1).landing).toBeNull();
    expect(newBattle(landOf('ridge', 1), ['FRA', 'GER'], BATTLE_GROUP, 1, { ...plan, landing: landingOf('ridge', 1) }).landing).toBeNull();
  });

  /** Who won the landing of `seed`, the holder or who came: fought once, and judged as it goes. */
  const landed = new Map<number, 'the holder' | 'the landing'>();
  const foughtAshore = (seed: number): 'the holder' | 'the landing' => {
    const known = landed.get(seed);
    if (known !== undefined) return known;
    const defender = (seed % 2) as 0 | 1;
    const b = newBattle(landOf('coast', seed, defender === 0), ['FRA', 'GER'], BATTLE_GROUP, seed, {
      defender, attack: ATTACK_GROUPS.coast!, reserve: RESERVE_GROUP, landing: landingOf('coast', defender),
    });
    const land = b.land;
    const wrong: string[] = [];
    while (!b.over && b.hour < LIMIT_HOURS + 2) {
      fight(b, 4, [0, 1]);
      if (wrong.length < 5) wrong.push(...misplaced(b, land).map((w) => `seed ${seed}, hour ${b.hour.toFixed(0)}: ${w}`));
    }
    // The beaten leave or stand where they may: no one is left in the sea, whoever lost.
    const loser = b.over!.winner === 0 ? 1 : 0;
    for (let h = 0; h < 120 && living(b, loser).some((e) => !e.fled); h++) stepBattle(b, 1);
    wrong.push(...misplaced(b, land).map((w) => `seed ${seed}, after: ${w}`));
    for (const e of living(b, loser)) expect(e.fled, `seed ${seed}: ball ${e.id} of the beaten`).toBe(true);
    expect(wrong).toEqual([]);
    expect(b.over, `seed ${seed}`).not.toBeNull();
    expect(b.over!.winner, `seed ${seed}`).not.toBeNull();
    const who = b.over!.winner === defender ? 'the holder' : 'the landing';
    landed.set(seed, who);
    return who;
  };
  const SIX = [1, 2, 3, 4, 5, 6];
  it.each(SIX)('a landing is fought to an end, from either sea, and nobody is left in the water: battle %i', (seed) => {
    expect(['the holder', 'the landing']).toContain(foughtAshore(seed));
  });

  it('neither the landing nor the holder always wins', () => {
    const won = SIX.map(foughtAshore);
    expect(won).toContain('the holder');
    expect(won).toContain('the landing');
  });
});

describe('the diorama: the game\'s forces (ADR-1276)', () => {
  const two = (west: string, east: string): readonly [Forces, Forces] => [parseForces(west, 1), parseForces(east, 101)];
  const count = (balls: readonly { unit: string }[], unit: string): number => balls.filter((x) => x.unit === unit).length;

  it('a formation is one of the game\'s templates: its elements\' men, guns and tanks, its org and supply', () => {
    const f = formationOf('infantry_div', 7, 0.8, 0.6);
    expect(f).toEqual({ id: 7, template: 'infantry_div', org: 0.8, supply: 0.6, elements: [{ unit: 'infantry', strength: 12000 }, { unit: 'artillery', strength: 36 }, { unit: 'anti_tank', strength: 12 }] });
    expect(formationOf('infantry_div', 1, 1, 1, 0.5).elements[0]).toEqual({ unit: 'infantry', strength: 6000 });
    expect(() => formationOf('no_such_div', 1)).toThrow();
    // Every land template of the game fields: each of its units is one the diorama has a rule and a ball for.
    for (const id of TEMPLATE_IDS) for (const e of formationOf(id, 1).elements) expect(unitRule(e.unit).size, `${id}: ${e.unit}`).toBeGreaterThan(0);
    const parsed = parseForces('infantry_div*2+panzer_div@0.8/0.9%0.75', 5);
    expect(parsed.map((x) => [x.id, x.template, x.org, x.supply])).toEqual([[5, 'infantry_div', 1, 1], [6, 'infantry_div', 1, 1], [7, 'panzer_div', 0.8, 0.9]]);
    expect(parsed[2]!.elements[0]).toEqual({ unit: 'tank_light', strength: 225 });
    expect(() => parseForces('infantry_div*')).toThrow();
  });

  it('a ball stands for as many elements as keeps the larger side within the cap, the same for both', () => {
    // A division is 28 elements: a ball an element.
    const one = fieldForces(two('infantry_div', 'infantry_div'));
    expect(one.scale).toBe(1);
    expect([count(one.balls[0], 'infantry'), count(one.balls[0], 'artillery'), count(one.balls[0], 'anti_tank')]).toEqual([24, 3, 1]);
    // Two: a ball stands for two; what the rounding owes goes to the unit with no ball (the anti-tank guns) before the guns' second.
    const pair = fieldForces(two('infantry_div*2', 'infantry_div'));
    expect(pair.scale).toBe(2);
    expect(pair.balls[0]).toHaveLength(28);
    expect(pair.balls[1]).toHaveLength(14);
    expect(count(pair.balls[0], 'anti_tank')).toBe(2);
    expect(new Set(pair.balls[0].map((x) => x.formation))).toEqual(new Set([1, 2]));
    // Many against few: the many are within the cap, the few are as few as they are.
    const many = fieldForces(two('infantry_div_square*6+panzer_div*2', 'garrison_brigade'));
    expect(many.balls[0].length).toBeLessThanOrEqual(MAX_BALLS);
    expect(many.balls[0].length).toBeGreaterThan(MAX_BALLS - 6);
    expect(many.balls[1]).toHaveLength(1);
    // A side's supply is its formations', by their men; a ball has its formation's org.
    const mixed = fieldForces([parseForces('infantry_div@0.5/0.4+infantry_div@1/1'), parseForces('infantry_div', 101)]);
    expect(mixed.supply[0]).toBeCloseTo(0.7, 9);
    expect(mixed.supply[1]).toBe(1);
    expect(new Set(mixed.balls[0].filter((x) => x.formation === 1).map((x) => x.org))).toEqual(new Set([0.5]));
  });

  it('with no forces a battle is its groups as before; with them it is their balls, formed up where they can stand', () => {
    const plain = newBattle(landOf('ridge'), TAGS, BATTLE_GROUP, 1);
    expect(plain.forces).toBeNull();
    expect(plain.scale).toBe(1);
    expect(plain.elements.every((e) => e.formation === -1 && e.lead === 1)).toBe(true);
    const forces = two('infantry_div_square*4+panzer_div*2', 'infantry_div*5+tank_corps');
    for (const [name, defender] of [['ridge', undefined], ['pass', 1], ['city', 0], ['coast', 1], ['coast', 0], ['marsh', undefined]] as const) {
      const land = landOf(name, 2, defender === 0);
      const b = newBattle(land, TAGS, BATTLE_GROUP, 2, { forces, ...(defender === undefined ? {} : { defender, attack: ATTACK_GROUPS[name]!, reserve: RESERVE_GROUP, landing: landingOf(name, defender) }) });
      // 268 elements against 193: a ball for seven, 38 balls and 28.
      expect(b.scale).toBe(7);
      expect(living(b, 0).length, name).toBe(38);
      expect(living(b, 1).length, name).toBe(28);
      expect(living(b, 0).length, name).toBeLessThanOrEqual(MAX_BALLS);
      expect(misplaced(b, land), `${name} held by ${defender}`).toEqual([]);
      // The forces are what came: no group's attack, no reserve to call.
      expect(canReserve(b, 0) || canReserve(b, 1)).toBe(false);
      expect(b.elements.every((e) => e.formation > 0)).toBe(true);
    }
  });

  it('a formation that came with half its org fires as half of it', () => {
    const at = (org: number): number => {
      const b = newBattle(landOf('ridge'), TAGS, BATTLE_GROUP, 1, { forces: [parseForces(`infantry_div@${org}`), parseForces('infantry_div', 101)] });
      return volley(b, living(b, 0)[0]!, living(b, 1)[0]!);
    };
    expect(at(0.5) / at(1)).toBeCloseTo(ORG_FIRE + (1 - ORG_FIRE) * 0.5, 9);
  });

  it('the result is by formation: nothing lost where nothing was fought, and what was lost is its balls\' share', () => {
    const forces = two('infantry_div+light_infantry_div', 'infantry_div');
    // Given up at once: no one lost a man; the side that went is the one whose formations fall back.
    const quit = newBattle(landOf('ridge'), TAGS, BATTLE_GROUP, 4, { forces });
    expect(resultOf(quit)).toBeNull();
    concede(quit, 1);
    fight(quit, 2, []);
    const none = resultOf(quit)!;
    expect(none.winner).toBe(0);
    expect(none.formations.map((f) => [f.id, f.side, f.lost, f.retreats])).toEqual([[1, 0, 0, false], [2, 0, 0, false], [101, 1, 0, true]]);
    expect(none.formations[0]!.elements).toEqual(forces[0][0]!.elements);
    expect(none.final).toBe(false);
    for (let h = 0; h < 200; h++) stepBattle(quit, 1);
    expect(resultOf(quit)!.final).toBe(true);
    expect(resultOf(quit)!.formations.every((f) => f.lost === 0)).toBe(true);
    // Fought out: the same seed, the same result; a formation loses no more than it had, and a side's formations
    // lose together the share its balls lost.
    const run = (): NonNullable<ReturnType<typeof resultOf>> => {
      const b = newBattle(landOf('ridge'), TAGS, BATTLE_GROUP, 4, { forces });
      b.sides[0].ai = true;
      fight(b, LIMIT_HOURS + 2, [0, 1]);
      return resultOf(b)!;
    };
    const r = run();
    expect(run()).toEqual(r);
    expect(r.scale).toBe(2);
    for (const s of [0, 1] as const) {
      const mine = r.formations.filter((f) => f.side === s);
      for (const f of mine) {
        expect(f.lost).toBeGreaterThanOrEqual(0);
        expect(f.lost).toBeLessThanOrEqual(f.men);
        for (const e of f.elements) expect(e.strength).toBeGreaterThanOrEqual(0);
        expect(f.retreats).toBe(r.winner !== s);
        expect(f.org).toBeLessThanOrEqual(1);
      }
      const share = mine.reduce((k, f) => k + f.lost, 0) / mine.reduce((k, f) => k + f.men, 0);
      const side = r.sides[s]!;
      expect(Math.abs(share - (1 - side.men / side.menStart)), `side ${s}`).toBeLessThan(0.06);
      expect(share).toBeGreaterThan(0);
    }
  }, 300_000);

  it('the larger force wins, and soon; of two the same, neither is the one that always wins', () => {
    for (const seed of [1, 2]) {
      const b = newBattle(landOf('ridge', seed), TAGS, BATTLE_GROUP, seed, { forces: two('infantry_div*3+panzer_div', 'infantry_div') });
      b.sides[0].ai = true;
      fight(b, LIMIT_HOURS + 2, [0, 1]);
      expect(b.over?.winner, `seed ${seed}`).toBe(0);
      expect(b.over!.hour).toBeLessThan(200);
    }
    // The balls of the side fielded first moved first every step, and it won every such battle (ADR-1276): the
    // order turns about with the steps now.
    const won = [2, 3].map((seed) => {
      const b = newBattle(landOf('ridge', seed), TAGS, BATTLE_GROUP, seed, { forces: two('infantry_div*2', 'infantry_div*2') });
      b.sides[0].ai = true;
      fight(b, LIMIT_HOURS + 2, [0, 1]);
      return b.over?.winner;
    });
    expect(won).toEqual([0, 1]);
  }, 300_000);
});

describe('the diorama: anti-aircraft guns and strikes from the air (ADR-1277)', () => {
  const two = parseForces('infantry_div*2', 1);
  const guns = parseForces('infantry_div*2+anti_air*4', 101);
  const plain = parseForces('infantry_div*2', 101);
  const cas = parseWings('close_support_group', 1);
  /** The air's events of a battle's first `hours`, with no AI: the balls stand where they formed up. */
  const passes = (b: Battle, hours: number): Extract<BattleEvent, { type: 'air' }>[] => {
    const out: Extract<BattleEvent, { type: 'air' }>[] = [];
    for (let h = 0; h < hours && !b.over; h++) {
      stepBattle(b, 1);
      for (const e of takeEvents(b)) if (e.type === 'air') out.push(e);
    }
    return out;
  };
  const start = (east: Forces, wings: readonly [Wings, Wings] | undefined, more: Parameters<typeof newBattle>[4] = {}): Battle =>
    newBattle(landOf('ridge', 3), TAGS, BATTLE_GROUP, 3, { forces: [two, east], ...(wings ? { air: wings } : {}), ...more });

  it('the figures are the game\'s; an anti-aircraft gun is a ball of its own with the game\'s fire at aircraft', () => {
    expect(air.STRIKE_FIRE).toBe(GAME_STRIKE_FIRE);
    expect(air.AA_FIRE).toBe(GAME_AA_FIRE);
    expect(air.DISPERSED_STRIKE).toBe(GAME_DISPERSED_STRIKE);
    expect(air.BREAK_OFF).toBe(GAME_BREAK_OFF);
    const gun = unitRule('anti_air');
    expect(gun.model).toBe('flak');
    expect(gun.aa).toBe(30);
    expect(unitRule('infantry').aa).toBeLessThan(1);
    expect(air.UNITS).toContain('anti_air');
    // Four elements at a scale of 2: two balls, each a formation's.
    const b = start(guns, undefined);
    expect(b.elements.filter((e) => e.rule.id === 'anti_air')).toHaveLength(2);
    expect(misplaced(b, b.land)).toEqual([]);
    expect(cas).toEqual([{ id: 1, template: 'close_support_group', unit: 'close_air_support', aircraft: cas[0]!.aircraft }]);
    expect(cas[0]!.aircraft).toBeGreaterThan(0);
    expect(() => parseWings('infantry_div')).toThrow();
  });

  it('with no wings nothing comes over; with them they come of themselves every eighth hour, by day and in clear air', () => {
    expect(passes(start(plain, undefined), 30)).toEqual([]);
    const b = start(plain, [cas, []]);
    const seen = passes(b, 30);
    expect(seen.map((e) => e.side)).toEqual([0, 0, 0]);
    expect(seen[0]!.aircraft).toBe(cas[0]!.aircraft);
    // The bombs fall on the enemy alone, and take men.
    for (const e of seen) for (const h of e.hits) expect(b.elements[h.target]!.side).toBe(1);
    expect(seen.flatMap((e) => e.hits).reduce((s, h) => s + h.men, 0)).toBeGreaterThan(0);
    expect(b.air[0]).toEqual([expect.objectContaining({ id: 1, strikes: 3, off: false })]);
    expect(b.air[1]).toEqual([]);
    expect(passes(start(plain, [cas, []], { night: true }), 30)).toEqual([]);
    expect(passes(start(plain, [cas, []], { weather: 'fog' }), 30)).toEqual([]);
    expect(passes(start(plain, [cas, []], { weather: 'rain' }), 30)).toHaveLength(3);
    // The same seed, the same strikes.
    expect(passes(start(plain, [cas, []]), 30)).toEqual(seen);
    // In quarter-hour steps, as the page takes them: a pass an eighth hour still, not one a step.
    const fine = start(plain, [cas, []]);
    const quarters: BattleEvent[] = [];
    for (let k = 0; k < 120; k++) {
      stepBattle(fine, 0.25);
      quarters.push(...takeEvents(fine).filter((e) => e.type === 'air'));
    }
    expect(quarters).toEqual(seen);
    // A battle over: no wing comes, the beaten side's or the winner's, and the result stands.
    const done = start(plain, [cas, cas]);
    concede(done, 1);
    stepBattle(done, 1);
    const was = JSON.stringify(resultOf(done)!.wings);
    expect(passes(done, 30)).toEqual([]);
    expect(JSON.stringify(resultOf(done)!.wings)).toBe(was);
  });

  it('anti-aircraft guns under a strike take more of its aircraft and less falls on the ground; a wing a quarter down turns home', () => {
    const open = start(plain, [cas, []]);
    const held = start(guns, [cas, []]);
    // The guns stand where the wings aim: with their side's thickest.
    const at = passes(start(guns, [cas, []]), 9)[0]!;
    for (const e of held.elements) {
      if (e.rule.id !== 'anti_air') continue;
      e.x = at.x;
      e.y = at.y + 1;
    }
    const a = passes(open, 140);
    const g = passes(held, 140);
    const men = (list: typeof a): number => list.flatMap((e) => e.hits).reduce((s, h) => s + h.men, 0);
    const down = (list: typeof a): number => list.reduce((s, e) => s + e.lost, 0);
    expect(g[0]!.flak).toBeGreaterThan(a[0]!.flak * 3);
    expect(g[0]!.lost).toBeGreaterThan(a[0]!.lost * 3);
    // The first pass on the same balls, struck for the first time: less by the guns' fire, as the rule says.
    const first = (list: typeof a): number => list[0]!.hits.reduce((s, h) => s + h.men, 0);
    expect(first(g)).toBeLessThan(first(a) * 0.75);
    expect(men(g)).toBeLessThan(men(a));
    expect(down(g)).toBeGreaterThan(down(a));
    // The wing over the guns has turned home, and comes no more; the other flies on.
    const home = held.air[0][0]!;
    expect(home.off).toBe(true);
    expect(home.start - home.aircraft).toBeGreaterThanOrEqual(cas[0]!.aircraft * air.BREAK_OFF);
    expect(home.strikes).toBeLessThan(open.air[0][0]!.strikes);
    expect(g.length).toBe(home.strikes);
    expect(open.air[0][0]!.off).toBe(false);
    // The result, once a side has given the battle up, says what each wing came back with.
    concede(held, 1);
    stepBattle(held, 1);
    const back = resultOf(held)!.wings;
    expect(back).toEqual([{ id: 1, unit: cas[0]!.unit, side: 0, aircraft: Math.round(home.aircraft), lost: cas[0]!.aircraft - Math.round(home.aircraft), brokeOff: true, strikes: home.strikes }]);
  });
});
