/**
 * The heroes in a battle fought by hand (ROADMAP R411, ADR-1335): a hero ship is a ship of the diorama's sea with
 * the figures of `data/units/heroes.json`, a battle of the game's with one is handed over with it, and what the
 * hand does to it the game takes as it takes its own: a hero sunk is lost and comes back after HERO_RETURN_HOURS,
 * a hero hit keeps what it took. On land a hero is a tank ball of one (ADR-1279) and its result names it.
 */
import { describe, expect, it } from 'vitest';
import heroesJson from '../../data/units/heroes.json' with { type: 'json' };
import { thinkSide } from '../../src/app/diorama/ai';
import { newBattle, resultOf, stepBattle } from '../../src/app/diorama/battle';
import { planOf, type HandedOver } from '../../src/app/diorama/handover';
import { landOf } from '../../src/app/diorama/maps';
import { BATTLE_GROUP } from '../../src/app/diorama/rules';
import { fieldOf } from '../../src/app/diorama/spec';
import { newSeaBattle, seaResultOf, stepSea } from '../../src/app/diorama/seaBattle';
import { thinkSea } from '../../src/app/diorama/seaAi';
import { seaPlanOf } from '../../src/app/diorama/seaHandover';
import { HERO_SHIP_IDS, isShip, LIMIT_MINUTES, shipRule } from '../../src/app/diorama/seaRules';
import { unitRule, VOLLEY_HOURS } from '../../src/app/diorama/rules';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { HERO_DUEL_SHARE, resultCommand, type GameBattle } from '../../src/shared/gameBattle';
import { parseForces } from '../../src/app/diorama/forces';
import { seaResultCommand, type GameSeaBattle } from '../../src/shared/gameSeaBattle';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938, TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { elementIndex } from '../../src/sim/systems/elements';
import { gameBattleOf } from '../../src/sim/systems/gameBattle';
import { gameSeaBattleOf } from '../../src/sim/systems/gameSeaBattle';
import { HERO_RETURN_HOURS, heroHealth } from '../../src/sim/systems/heroes';
import { declareWar } from '../../src/sim/systems/war';
import { applyCommand } from '../../src/sim/tick';
import { Domain, navOf, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';
import { withoutTraits } from '../helpers/sim1938';

const { w: W } = SIZE_1938;
const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const GER = id('GER');
const ENG = id('ENG');
const names = { tagOf: (n: number): string => TAGS_1938[n - 1] ?? `N${n}`, templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 };

/** The hero of template `tpl` in a world with the heroes on: its formation and its row of the roster. */
function heroOf(world: World, tpl: string): { f: number; row: number } {
  const t = TEMPLATES_1938.findIndex((x) => x.id === tpl);
  for (const [f, row] of world.heroes) if (world.heroRoster[row]!.template === t) return { f, row };
  throw new Error(`no hero ${tpl}`);
}

/** Germany at war with the United Kingdom, the AI off; Hood 20 km from Bismarck in the open Atlantic, an hour into their battle. */
function met(): { sim: Sim; world: World; hood: { f: number; row: number }; bismarck: { f: number; row: number }; g: GameSeaBattle } {
  const sim = new Sim({ scenario: '1938', seed: 4302, assets: assets1938(W), options: { heroes: 'on' } });
  const world = sim.world;
  world.settings.aiEnabled = false;
  withoutTraits(world, GER, ENG);
  expect(declareWar(world, GER, ENG, true)).not.toBeNull();
  const [cx, cy] = cellOf(-32, 47, W, SIZE_1938.h).map(Math.floor) as [number, number];
  const kx = navOf(world).grid.kx[cy]!;
  const hood = heroOf(world, 'hero_hood');
  const bismarck = heroOf(world, 'hero_bismarck');
  const c = world.formations.cols;
  c.x[hood.f] = cx + 0.5;
  c.y[hood.f] = cy + 0.5;
  c.x[bismarck.f] = cx + 0.5 + 20 / kx;
  c.y[bismarck.f] = cy + 0.5;
  sim.step(1);
  const g = gameSeaBattleOf(world, hood.f, names)!;
  expect(g, 'Hood and Bismarck have met').not.toBeNull();
  return { sim, world, hood, bismarck, g };
}

describe('the heroes in a battle fought by hand (ROADMAP R411)', () => {
  it('the seven hero ships are ships of the diorama\'s sea, with their own figures', () => {
    const rows = heroesJson.types.filter((u) => u.domain === 'sea');
    expect(HERO_SHIP_IDS).toEqual(rows.map((u) => u.id));
    expect(rows.length).toBe(7);
    for (const row of rows) {
      expect(isShip(row.id)).toBe(true);
      const r = shipRule(row.id);
      expect(r.cls).toBe('bb');
      expect(r.hard).toBe(row.stats.hard);
      expect(r.armor).toBe(row.stats.armor);
      expect(r.piercing).toBe(row.stats.piercing);
      expect(r.hp).toBe(row.stats.hpPerUnit);
      expect(r.rangeKm).toBe(row.stats.range_km);
      expect(r.kmh).toBe(row.stats.speed_kmh);
    }
    // A hero of the land is no ship, and a hero ship no ball.
    expect(isShip('hero_maus')).toBe(false);
    expect(() => unitRule('hero_hood')).toThrow();
    expect(unitRule('hero_maus').model).toBe('armour');
  });

  it('Hood against Bismarck is handed over whole, fought to an end, and its result is of the two', () => {
    const { g } = met();
    expect(g.sides[0].fleets.flatMap((f) => f.ships.map((s) => s.unit))).toEqual(['hero_hood']);
    expect(g.sides[1].fleets.flatMap((f) => f.ships.map((s) => s.unit))).toEqual(['hero_bismarck']);
    const handed = seaPlanOf(g);
    expect(handed.skipped).toEqual([]);
    // What the page fetches for the game's battle (`seaMain.ts`): each hero's own model (ADR-1338).
    expect(handed.plan.fleets.flatMap((side) => side.flatMap((f) => f.ships.map((s) => shipRule(s.unit).model)))).toEqual(['hero-hood', 'hero-bismarck']);
    const b = newSeaBattle(handed.plan, g.seed);
    expect(b.ships.map((s) => s.rule.id).sort()).toEqual(['hero_bismarck', 'hero_hood']);
    for (let k = 0; k < LIMIT_MINUTES + 5 && !b.over; k++) {
      thinkSea(b, 0);
      thinkSea(b, 1);
      stepSea(b, 1);
    }
    expect(b.over).not.toBeNull();
    const r = seaResultOf(b)!;
    const cmd = seaResultCommand(g, g.sides[0].fleets[0]!.id, r);
    expect(cmd.fleets.map((f) => f.ships.length)).toEqual([1, 1]);
    // The two have fired on each other.
    expect(cmd.fleets.some((f) => f.ships[0]!.ships === 0 || f.ships[0]!.wound > 0)).toBe(true);
  }, 120_000);

  it('a hero sunk by hand is lost as one the game sinks, and a hero hit keeps what it took', () => {
    const { sim, world, hood, bismarck, g } = met();
    const told: number[][] = [];
    const shipOf = (side: 0 | 1): { fleet: number; e: number; wound: number } => {
      const f = g.sides[side].fleets[0]!;
      return { fleet: f.id, e: f.ships[0]!.e, wound: f.ships[0]!.wound };
    };
    const ours = shipOf(0);
    const theirs = shipOf(1);
    const hurt = Math.max(0.4, ours.wound);
    const cmd = seaResultCommand(g, hood.f, {
      winner: 0,
      fleets: [
        { id: ours.fleet, breaks: false, ships: [{ e: ours.e, ships: 1, wound: hurt }] },
        { id: theirs.fleet, breaks: false, ships: [{ e: theirs.e, ships: 0, wound: 0 }] },
      ],
    });
    expect(applyCommand(world, cmd)).toBe(Refusal.None);
    // Bismarck: gone, told, and due back.
    expect(world.formations.has(bismarck.f)).toBe(false);
    expect(world.heroes.has(bismarck.f)).toBe(false);
    expect(world.heroReturn.get(bismarck.row)).toBe(world.tick + HERO_RETURN_HOURS);
    // Hood: afloat, with what it took.
    expect(world.heroes.get(hood.f)).toBe(hood.row);
    expect(heroHealth(world, hood.f)).toBeCloseTo(1 - hurt);
    // And the game goes on: Bismarck is not back the next hour.
    sim.step(1);
    expect(world.heroReturn.has(bismarck.row)).toBe(true);
    // Told as the game tells a hero's loss: a row of the history log.
    const h = world.history.rows;
    for (let i = 0; i < h.length; i += 6) if (h[i + 1] === EventKind.HeroLost) told.push([h[i + 2]!, h[i + 3]!]);
    expect(told).toEqual([[GER, bismarck.row]]);
  });
});

/**
 * The Maus beside a Polish division, Germany at war with Poland and the AI off, an hour into their battle; `wound`
 * is what the Maus has taken as the battle is handed over.
 */
function mausMet(wound: number): { sim: Sim; world: World; maus: { f: number; row: number }; el: number; g: GameBattle } {
  const POL = id('POL');
  const sim = new Sim({ scenario: '1938', seed: 4302, assets: assets1938(W), options: { heroes: 'on' } });
  const world = sim.world;
  world.settings.aiEnabled = false;
  withoutTraits(world, GER, POL);
  expect(declareWar(world, GER, POL, true)).not.toBeNull();
  const maus = heroOf(world, 'hero_maus');
  const c = world.formations.cols;
  let foe = 0;
  for (let f = 1; f < c.nation.length && foe === 0; f++) {
    if (world.formations.has(f) && c.nation[f] === POL && world.rules!.templates[c.template[f]!]?.domain === Domain.land && TEMPLATES_1938[c.template[f]!]!.id === 'infantry_div') foe = f;
  }
  expect(foe, 'a Polish division').toBeGreaterThan(0);
  c.x[maus.f] = c.x[foe]! + 0.4;
  c.y[maus.f] = c.y[foe]!;
  sim.step(1);
  const el = elementIndex(world).get(maus.f)![0]!;
  expect(world.elements.cols.strength[el]).toBe(1);
  world.elements.cols.wound[el] = wound;
  const g = gameBattleOf(world, maus.f, names)!;
  expect(g, 'the Maus is in a battle the hour fought').not.toBeNull();
  return { sim, world, maus, el, g };
}

/** The battle the page makes of a plan handed over (as `dioramaHandover.test.ts` makes it). */
function fieldOfPlan(plan: HandedOver): ReturnType<typeof newBattle> {
  const field = fieldOf(plan.spec);
  return newBattle(landOf(field.map, plan.seed), plan.tags as [string, string], BATTLE_GROUP, plan.seed, { forces: plan.forces, air: plan.air, weather: 'clear', ...(field.battle === 'meeting' ? {} : { defender: field.battle === 'defend' ? 0 : 1 }) });
}

describe('a land hero\'s health in a battle fought by hand (ADR-1341)', () => {
  it('goes into the battle with it: the game hands its wound over and the hero\'s ball has that much health', () => {
    const { g, maus } = mausMet(0.6);
    const mine = g.sides[0].formations.find((f) => f.id === maus.f)!;
    expect(mine.elements).toEqual([{ unit: 'hero_maus', strength: 1, wound: 0.6 }]);
    // No other formation's elements carry one.
    for (const side of g.sides) for (const f of side.formations) if (f.id !== maus.f) for (const e of f.elements) expect(e.wound).toBeUndefined();
    const plan = planOf(JSON.parse(JSON.stringify(g)) as GameBattle);
    const b = fieldOfPlan(plan);
    const ball = b.elements.find((e) => e.rule.id === 'hero_maus')!;
    expect(ball.health).toBeCloseTo(0.4, 6);
    // Every other ball has none: a tank is knocked out whole on a draw, as before.
    for (const e of b.elements) if (e !== ball) expect(e.health).toBeUndefined();
    // A whole one has all of it.
    const whole = mausMet(0);
    expect(whole.g.sides[0].formations.find((f) => f.id === whole.maus.f)!.elements).toEqual([{ unit: 'hero_maus', strength: 1 }]);
    const wp = planOf(whole.g);
    expect(fieldOfPlan(wp).elements.find((e) => e.rule.id === 'hero_maus')!.health).toBe(1);
  });

  it('is worn down in the battle a share at a time, and what it took comes back to the game', () => {
    const { world, g, maus, el } = mausMet(0.2);
    const plan = planOf(g);
    const b = fieldOfPlan(plan);
    const ball = b.elements.find((e) => e.rule.id === 'hero_maus')!;
    const seen = new Set<number>();
    for (let k = 0; k < 40000 && !b.over; k++) {
      thinkSide(b, 0);
      thinkSide(b, 1);
      stepBattle(b, 0.05);
      seen.add(Math.round(ball.health! * 1000));
    }
    expect(b.over, 'fought to an end').not.toBeNull();
    // It took fire and did not go at the first shell: its health passed through more than two values.
    expect(seen.size).toBeGreaterThan(2);
    const r = resultOf(b)!;
    const mine = r.formations.find((f) => f.id === maus.f)!;
    if (ball.out) {
      expect(mine.elements).toEqual([{ unit: 'hero_maus', strength: 0 }]);
    } else {
      expect(mine.elements).toEqual([{ unit: 'hero_maus', strength: 1, wound: Math.min(0.999, 1 - ball.health!) }]);
      expect(mine.elements[0]!.wound!).toBeGreaterThan(0.2);
    }
    expect(applyCommand(world, resultCommand(g, maus.f, r))).toBe(Refusal.None);
    if (ball.out) expect(world.heroes.has(maus.f)).toBe(false);
    else {
      expect(world.elements.cols.wound[el]).toBeCloseTo(1 - ball.health!, 6);
      expect(heroHealth(world, maus.f)).toBeCloseTo(ball.health!, 6);
    }
  });

  it('the game takes a wound that only goes up, of a hero alone; a hero gone is lost and comes back', () => {
    const result = (_g: GameBattle, f: number, left: { unit: string; strength: number; wound?: number }[]): Parameters<typeof resultCommand>[2] => ({
      formations: [{ id: f, elements: left, org: 1, retreats: false, arrived: true }], wings: [],
    });
    // Hit to a tenth of its health.
    const a = mausMet(0.3);
    expect(applyCommand(a.world, resultCommand(a.g, a.maus.f, result(a.g, a.maus.f, [{ unit: 'hero_maus', strength: 1, wound: 0.9 }])))).toBe(Refusal.None);
    expect(heroHealth(a.world, a.maus.f)).toBeCloseTo(0.1, 6);
    // A result that says it took less than it had: it keeps what it had. One past the whole of it is the most a wound is.
    const b = mausMet(0.3);
    expect(applyCommand(b.world, resultCommand(b.g, b.maus.f, result(b.g, b.maus.f, [{ unit: 'hero_maus', strength: 1, wound: 0.1 }])))).toBe(Refusal.None);
    expect(heroHealth(b.world, b.maus.f)).toBeCloseTo(0.7, 6);
    const c = mausMet(0.3);
    expect(applyCommand(c.world, resultCommand(c.g, c.maus.f, result(c.g, c.maus.f, [{ unit: 'hero_maus', strength: 1, wound: 7 }])))).toBe(Refusal.None);
    expect(c.world.elements.cols.wound[c.el]).toBeCloseTo(0.999, 6);
    // A wound named for a formation that is no hero is not taken.
    const d = mausMet(0.3);
    const foe = d.g.sides[1].formations.find((f) => f.arrives === undefined)!;
    const foeEl = elementIndex(d.world).get(foe.id)![0]!;
    const before = d.world.elements.cols.wound[foeEl]!;
    expect(applyCommand(d.world, resultCommand(d.g, d.maus.f, result(d.g, foe.id, foe.elements.map((e) => ({ ...e, wound: 0.5 })))))).toBe(Refusal.None);
    expect(d.world.elements.cols.wound[foeEl]).toBe(before);
    // Gone: lost, and back after HERO_RETURN_HOURS.
    const e = mausMet(0.3);
    expect(applyCommand(e.world, resultCommand(e.g, e.maus.f, result(e.g, e.maus.f, [{ unit: 'hero_maus', strength: 0 }])))).toBe(Refusal.None);
    expect(e.world.heroes.has(e.maus.f)).toBe(false);
    expect(e.world.heroReturn.get(e.maus.row)).toBe(e.world.tick + HERO_RETURN_HOURS);
  });
});

// ROADMAP R419 (found at R416): a hero's hard attack is thousands and the other hero is one unit, so the first
// volley ended both, 12 s into a battle by hand and in the first hour of the game's.
describe('a hero against a hero (ADR-1346)', () => {
  it('by hand: a volley takes HERO_DUEL_SHARE an hour of it at the most, so neither is out at the first shots', () => {
    const b = newBattle(landOf('meadow', 7), ['GER', 'USA'], BATTLE_GROUP, 7, { forces: [parseForces('hero_maus', 1), parseForces('hero_t28', 101)] });
    const heroes = b.elements.filter((e) => e.health !== undefined);
    expect(heroes.map((e) => e.rule.id).sort()).toEqual(['hero_maus', 'hero_t28']);
    let first = -1;
    const seen = new Set<number>();
    for (let k = 0; k < 20_000 && !b.over; k++) {
      thinkSide(b, 0);
      thinkSide(b, 1);
      stepBattle(b, 0.05);
      for (const e of heroes) {
        seen.add(Math.round(e.health! * 1000));
        if (first < 0 && e.health! < 1) {
          first = b.hour;
          // The first hit: a volley's cap and no more.
          expect(e.health!).toBeGreaterThanOrEqual(1 - HERO_DUEL_SHARE * VOLLEY_HOURS - 1e-9);
        }
      }
      // Six volleys' worth of hours after the first hit, both still stand (red before: both out at the first).
      if (first >= 0 && b.hour < first + 5 * VOLLEY_HOURS) for (const e of heroes) expect(e.out, `${e.rule.id} at ${b.hour}`).toBe(false);
    }
    expect(first, 'they met').toBeGreaterThan(0);
    expect(seen.size, 'worn down by steps').toBeGreaterThan(4);
  });

  it('in the game: an hour of a hero\'s fire takes HERO_DUEL_SHARE of a hero at the most; any other fire is as it was', () => {
    const USA = id('USA');
    const sim = new Sim({ scenario: '1938', seed: 4302, assets: assets1938(W), options: { heroes: 'on' } });
    const world = sim.world;
    world.settings.aiEnabled = false;
    withoutTraits(world, GER, USA);
    expect(declareWar(world, GER, USA, true)).not.toBeNull();
    const maus = heroOf(world, 'hero_maus');
    const t28 = heroOf(world, 'hero_t28');
    const c = world.formations.cols;
    c.x[t28.f] = c.x[maus.f]! + 0.4;
    c.y[t28.f] = c.y[maus.f]!;
    const ec = world.elements.cols;
    const el = (f: number): number => elementIndex(world).get(f)![0]!;
    // The T28 stands in Germany: only it reaches the Maus, and Germany's divisions fire at it beside the Maus.
    for (let hour = 1; hour <= 6; hour++) {
      sim.step(1);
      expect(world.heroes.has(maus.f), `hour ${hour}: the Maus stands`).toBe(true);
      expect(ec.wound[el(maus.f)]!, `hour ${hour}: the Maus`).toBeLessThanOrEqual(hour * HERO_DUEL_SHARE + 1e-9);
      // Red before: both gone in the first hour.
      if (hour === 1) {
        expect(world.heroes.has(t28.f), 'the T28 stands after the first hour').toBe(true);
        expect(ec.wound[el(t28.f)]!, 'the Maus fired at it').toBeGreaterThanOrEqual(HERO_DUEL_SHARE - 1e-9);
        expect(ec.wound[el(t28.f)]!, 'and took a share, with what the divisions added').toBeLessThan(0.5);
      }
    }
  });
});
