/**
 * The heroes in a battle fought by hand (ROADMAP R411, ADR-1335): a hero ship is a ship of the diorama's sea with
 * the figures of `data/units/heroes.json`, a battle of the game's with one is handed over with it, and what the
 * hand does to it the game takes as it takes its own: a hero sunk is lost and comes back after HERO_RETURN_HOURS,
 * a hero hit keeps what it took. On land a hero is a tank ball of one (ADR-1279) and its result names it.
 */
import { describe, expect, it } from 'vitest';
import heroesJson from '../../data/units/heroes.json' with { type: 'json' };
import { newSeaBattle, seaResultOf, stepSea } from '../../src/app/diorama/seaBattle';
import { thinkSea } from '../../src/app/diorama/seaAi';
import { seaPlanOf } from '../../src/app/diorama/seaHandover';
import { HERO_SHIP_IDS, isShip, LIMIT_MINUTES, shipRule } from '../../src/app/diorama/seaRules';
import { unitRule } from '../../src/app/diorama/rules';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { seaResultCommand, type GameSeaBattle } from '../../src/shared/gameSeaBattle';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938, TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { gameSeaBattleOf } from '../../src/sim/systems/gameSeaBattle';
import { HERO_RETURN_HOURS, heroHealth } from '../../src/sim/systems/heroes';
import { declareWar } from '../../src/sim/systems/war';
import { applyCommand } from '../../src/sim/tick';
import { navOf, type World } from '../../src/sim/world';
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
