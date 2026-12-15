/**
 * The game hands the diorama a battle (ADR-1279): the sim's read of a battle of a world (`gameBattleOf`), and
 * what the diorama makes of it (`planOf`), on worlds at war from the checkpoints.
 */
import { describe, expect, it } from 'vitest';
import { thinkSide } from '../../src/app/diorama/ai';
import { newBattle, resultOf, stepBattle } from '../../src/app/diorama/battle';
import { fieldForces, MAX_BALLS } from '../../src/app/diorama/forces';
import { addressOf, battleOfAddress, FIRST_LIGHT, planOf } from '../../src/app/diorama/handover';
import { nameNation, nationName } from '../../src/app/diorama/strings';
import { foundedFlag } from '../../src/shared/flagPixels';
import { encodeRuns } from '../../src/shared/mapImport';
import { landOf } from '../../src/app/diorama/maps';
import { BATTLE_GROUP, unitRule } from '../../src/app/diorama/rules';
import { fieldOf, isSpecTerrain } from '../../src/app/diorama/spec';
import { leftBySide, summaryOf, type GameBattle } from '../../src/shared/gameBattle';
import { TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { Domain } from '../../src/sim/world';
import { ARRIVE_CAP, gameBattleOf, gameBattles, LEFT_CAP, leftToGame } from '../../src/sim/systems/gameBattle';
import { at1938 } from '../helpers/checkpoint';

const tagOf = (n: number): string => TAGS_1938[n - 1] ?? `N${n}`;
const names = { tagOf, templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 };

describe('the game hands the diorama a battle (ADR-1279)', () => {
  const sim = at1938(99, 4320);
  const world = sim.world;
  const list = gameBattles(world);
  const battles = list.map((b) => gameBattleOf(world, b.formation, names)).filter((g): g is GameBattle => g !== null);

  it('reading a battle changes nothing of the world', () => {
    const before = sim.hash();
    expect(list.length).toBeGreaterThan(0);
    for (const b of list) gameBattleOf(world, b.formation, names);
    gameBattles(world);
    expect(sim.hash()).toBe(before);
  });

  it('a battle is the formations in contact, as the game holds them: side 0 the asker\'s, each with its own org, supply and strength', () => {
    expect(battles.length).toBe(list.length);
    const c = world.formations.cols;
    for (const g of battles) {
      expect(isSpecTerrain(g.terrain)).toBe(true);
      expect(g.tick).toBe(world.tick);
      expect(g.date).toBe('1938-06-30');
      for (const s of [0, 1] as const) {
        const here = g.sides[s].formations.filter((f) => !f.arrives);
        expect(here.length).toBeGreaterThan(0);
        expect(g.sides[s].nations).toContain(g.sides[s].tag);
        for (const f of g.sides[s].formations) {
          expect(world.formations.has(f.id)).toBe(true);
          expect(world.offLand(f.id)).toBe(false);
          expect(f.nation).toBe(tagOf(c.nation[f.id]!));
          expect(f.org).toBe(c.org[f.id]);
          expect(f.supply).toBe(c.supply[f.id]);
          expect(c.engaged[f.id] === 1).toBe(!f.arrives);
          if (f.arrives) expect(f.arrives).toBeLessThanOrEqual(ARRIVE_CAP);
          expect(f.elements.length).toBeGreaterThan(0);
          for (const e of f.elements) expect(e.strength).toBeGreaterThan(0);
        }
        for (const w of g.sides[s].wings) {
          expect(world.isWing(w.id)).toBe(true);
          expect(w.mission).toBe(world.wingMission.get(w.id)!.kind);
        }
      }
      // The two sides are at war, nation by nation.
      for (const a of g.sides[0].formations) for (const b of g.sides[1].formations) expect(world.wars.atWar(c.nation[a.id]!, c.nation[b.id]!)).toBe(true);
      // Asked from the other side, the same battle the other way about.
      const other = gameBattleOf(world, g.sides[1].formations.find((f) => !f.arrives)!.id, names)!;
      expect(other.sides[0].formations.map((f) => f.id)).toEqual(g.sides[1].formations.map((f) => f.id));
      expect(other.holder).toBe(g.holder === null ? null : 1 - g.holder);
      expect([other.x, other.y, other.terrain, other.seed]).toEqual([g.x, g.y, g.terrain, g.seed]);
    }
    // A formation in no fight has no battle.
    let idle = -1;
    world.formations.forEach((f) => {
      if (idle < 0 && c.engaged[f] !== 1) idle = f;
    });
    expect(gameBattleOf(world, idle, names)).toBeNull();
  });

  it('every land unit and template the game can field has its ball; a hero\'s too', () => {
    const land = TEMPLATES_1938.filter((_, i) => world.rules!.templates[i]?.domain === Domain.land);
    expect(land.length).toBeGreaterThan(10);
    for (const t of land) {
      for (const e of t.elements) {
        expect(UNIT_IDS_1938).toContain(e.type);
        const rule = unitRule(e.type);
        expect(rule.size * rule.menPerUnit).toBeGreaterThan(0);
        expect(['infantry', 'grenadier', 'armour', 'artillery', 'flak']).toContain(rule.model);
      }
    }
    // A hero is one great tank: a tank ball of one.
    expect(unitRule('hero_maus')).toMatchObject({ model: 'armour', size: 1 });
  });

  it('the diorama fights what it is given: the same forces by id, within its balls, on the place\'s field, and to an end', () => {
    const g0 = battles[0]!;
    for (const g of battles) {
      const plan = planOf(g);
      expect(plan.skipped).toEqual([]);
      expect(plan.forces.map((side) => side.map((f) => f.id))).toEqual(g.sides.map((s) => s.formations.map((f) => f.id)));
      expect(plan.spec.stance).toBe(g.holder === null ? 'meeting' : g.holder === 0 ? 'defend' : 'attack');
      const fielded = fieldForces(plan.forces);
      for (const s of [0, 1] as const) {
        expect(fielded.balls[s].length).toBeGreaterThan(0);
        expect(fielded.balls[s].length).toBeLessThanOrEqual(MAX_BALLS);
      }
      // It travels in an address and comes back the same.
      expect(battleOfAddress(addressOf(g))).toEqual(g);
    }
    expect(addressOf(g0).startsWith('#game=')).toBe(true);
    expect(battleOfAddress(`?game=${encodeURIComponent(JSON.stringify(g0))}`)).toEqual(g0);
    expect(battleOfAddress('#game=nonsense')).toBeNull();
    expect(battleOfAddress(`#game=${encodeURIComponent(JSON.stringify({ v: 1, sides: [{}, {}], terrain: 'plains' }))}`)).toBeNull();
    // By night it opens at first light; a wing on patrol flies cover and does not bomb.
    expect(planOf({ ...g0, hour: 23 }).hour).toBe(FIRST_LIGHT);
    expect(planOf({ ...g0, hour: 14 }).hour).toBe(14);
    const flown: GameBattle = JSON.parse(JSON.stringify(g0)) as GameBattle;
    flown.sides[0].wings = [
      { id: 1, template: 'tactical_bomber_group', nation: 'GER', unit: 'bomber_tactical', aircraft: 20, mission: 'patrol' },
      { id: 2, template: 'tactical_bomber_group', nation: 'GER', unit: 'bomber_tactical', aircraft: 20, mission: 'strike' },
    ];
    expect(planOf(flown).air[0].map((w) => w.cover === true)).toEqual([true, false]);
    expect(battleOfAddress('?map=ridge')).toBeNull();
    // Fought: the smallest of them, AI against AI.
    const g = battles[battles.length - 1]!;
    const plan = planOf(g);
    const field = fieldOf(plan.spec);
    const b = newBattle(landOf(field.map, plan.seed), plan.tags as [string, string], BATTLE_GROUP, plan.seed, { forces: plan.forces, air: plan.air, weather: 'clear', ...(field.battle === 'meeting' ? {} : { defender: field.battle === 'defend' ? 0 : 1 }) });
    b.sides[0].ai = true;
    while (!b.over && b.hour < 1300) {
      thinkSide(b, 0);
      thinkSide(b, 1);
      stepBattle(b, 1);
    }
    const r = resultOf(b)!;
    expect(r.formations.map((f) => f.id).sort((x, y) => x - y)).toEqual(g.sides.flatMap((s) => s.formations.map((f) => f.id)).sort((x, y) => x - y));
    for (const f of r.formations) expect(f.lost).toBeLessThanOrEqual(f.men);
  }, 300_000);

  it('what the diorama has no ball for is left out and said', () => {
    const g: GameBattle = JSON.parse(JSON.stringify(battles[0]!)) as GameBattle;
    g.sides[0].formations[0]!.elements.push({ unit: 'death_ray', strength: 3 });
    g.sides[1].wings.push({ id: 9999, template: 'x', nation: 'GER', unit: 'zeppelin', aircraft: 4, mission: 'strike' });
    const plan = planOf(g);
    expect(plan.skipped).toEqual(['death_ray', 'zeppelin']);
    expect(plan.forces[0][0]!.elements.some((e) => e.unit === 'death_ray')).toBe(false);
    expect(plan.air[1].some((w) => w.unit === 'zeppelin')).toBe(false);
  });

  it('the place the game names, a nation\'s name there and a founded nation\'s flag come with it (ADR-1285)', () => {
    const g: GameBattle = JSON.parse(JSON.stringify(battles[0]!)) as GameBattle;
    expect(planOf(g).place).toBeUndefined();
    const flag = foundedFlag(212, 0x336699);
    g.place = 'Smolensk';
    g.sides[1] = { ...g.sides[1], tag: 'N212', name: '=Free State', flag };
    const plan = planOf(battleOfAddress(addressOf(g))!);
    expect(plan.place).toBe('Smolensk');
    expect(plan.tags[1]).toBe('N212');
    expect(plan.nations[1]).toEqual({ tag: 'N212', name: '=Free State', flag });
    expect(plan.nations[0]).toEqual({ tag: g.sides[0].tag });
    // A flag drawn in the game comes as its pixels; runs that are not a whole flag's are none. An identity taken, as its tag.
    const drawn = new Uint32Array(36 * 24).fill(0x123456);
    drawn[5] = 0xff0000;
    g.sides[0] = { ...g.sides[0], pixels: encodeRuns(drawn), flies: 'FRA' };
    const again = planOf(battleOfAddress(addressOf(g))!);
    expect([...again.nations[0]!.pixels!]).toEqual([...drawn]);
    expect(again.nations[0]!.flies).toBe('FRA');
    g.sides[0] = { ...g.sides[0], pixels: [0x123456, 7] };
    expect(planOf(g).nations[0]!.pixels).toBeUndefined();
    nameNation('N212', '=Free State');
    expect(nationName('N212')).toBe('Free State');
    nameNation(g.sides[0].tag, `nation.${g.sides[0].tag}`);
    expect(nationName(g.sides[0].tag)).not.toContain('nation.');
  });

  it('the battle left to the game is played on a copy: the world is as it was, and each formation has at most what it had (ADR-1288)', { timeout: 300_000 }, () => {
    const before = sim.hash();
    const asked = list[0]!.formation;
    const g = gameBattleOf(world, asked, names)!;
    const copy = at1938(99, 4320);
    expect(copy.hash()).toBe(before);
    const left = leftToGame(copy.world, () => copy.step(1), asked)!;
    expect(sim.hash()).toBe(before);
    expect(left.hours).toBeGreaterThan(0);
    expect(left.hours).toBeLessThanOrEqual(LEFT_CAP);
    expect(left.over).toBe(gameBattleOf(copy.world, asked, names) === null);
    const sum = (es: readonly { strength: number }[]): number => es.reduce((n, e) => n + e.strength, 0);
    const here = g.sides.flatMap((s) => s.formations.filter((f) => f.arrives === undefined));
    expect(Object.keys(left.left).map(Number).sort((a, b) => a - b)).toEqual(here.map((f) => f.id).sort((a, b) => a - b));
    const by = leftBySide(g, left);
    for (const s of [0, 1] as const) {
      expect(by.sides[s]!.before).toBe(sum(g.sides[s].formations.filter((f) => f.arrives === undefined).flatMap((f) => f.elements)));
      expect(by.sides[s]!.left).toBeLessThanOrEqual(by.sides[s]!.before);
    }
    // Someone lost something: it was a battle.
    expect(by.sides[0]!.left + by.sides[1]!.left).toBeLessThan(by.sides[0]!.before + by.sides[1]!.before);
    // The same again from the same world: the same.
    const again = at1938(99, 4320);
    expect(leftToGame(again.world, () => again.step(1), asked)).toEqual(left);
    expect(leftToGame(world, () => {}, -1)).toBeNull();
  });

  it('what a fought battle cost is told by side and formation: what is left of what there was (ADR-1287)', () => {
    const g: GameBattle = JSON.parse(JSON.stringify(battles[0]!)) as GameBattle;
    const all = g.sides.flatMap((s) => s.formations);
    const first = all[0]!;
    const half = first.elements.map((e) => ({ unit: e.unit, strength: Math.floor(e.strength / 2) }));
    const s = summaryOf(g, { winner: 1, formations: all.map((f) => ({ id: f.id, elements: f === first ? half : f.elements, retreats: f === first, arrived: true })) });
    const sum = (es: readonly { strength: number }[]): number => es.reduce((n, e) => n + e.strength, 0);
    expect(s.winner).toBe(1);
    expect(s.sides[0]!.formations[0]).toEqual({ id: first.id, template: first.template, before: sum(first.elements), left: sum(half), retreats: true });
    expect(s.sides[0]!.before - s.sides[0]!.left).toBe(sum(first.elements) - sum(half));
    expect(s.sides[1]!.left).toBe(s.sides[1]!.before);
    // One that never came onto the field is as it was, whatever is said of it.
    const none = summaryOf(g, { winner: 0, formations: [{ id: first.id, elements: [], retreats: true, arrived: false }] });
    expect(none.sides[0]!.formations[0]).toMatchObject({ left: sum(first.elements), retreats: false });
  });
});
