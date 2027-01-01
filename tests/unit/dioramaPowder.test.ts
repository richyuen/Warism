/**
 * A battle of 1805 or 1848 fought by hand (ROADMAP R560): the arms of the time on the diorama's field (`src/app/diorama/rules.ts`), how a battle of them
 * goes there, what the game hands over and what comes back to it. How the losses by hand and left to the game compare: `npx tsx tools/diorama/fromSave.ts`.
 */
import { describe, expect, it } from 'vitest';
import w1805 from '../../data/scenarios/1805/warfare.json' with { type: 'json' };
import w1848 from '../../data/scenarios/1848/warfare.json' with { type: 'json' };
import landJson from '../../data/units/land1848.json' with { type: 'json' };
import templatesJson from '../../data/templates/land1848.json' with { type: 'json' };
import { thinkSide } from '../../src/app/diorama/ai';
import { concede, newBattle, resultOf, stepBattle, volley, type Battle, type Plan } from '../../src/app/diorama/battle';
import { parseForces } from '../../src/app/diorama/forces';
import { addressOf, battleOfAddress, planOf } from '../../src/app/diorama/handover';
import { wornIn } from '../../src/app/diorama/hats';
import { landOf } from '../../src/app/diorama/maps';
import manifestJson from '../../src/app/diorama/models/manifest.json' with { type: 'json' };
import { BATTLE_GROUP, BICORNES_1805, enterHours, POWDER_FIRE, POWDER_LOSS_TO_BREAK, POWDER_LOOK, POWDER_UNITS, powderLook, Terrain as FieldTerrain, UNITS, unitRule } from '../../src/app/diorama/rules';
import { fieldOf } from '../../src/app/diorama/spec';
import { nameNation, nationName } from '../../src/app/diorama/strings';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { resultCommand, withoutLate, type GameBattle } from '../../src/shared/gameBattle';
import { geometryOf } from '../../src/shared/scenarios';
import { Terrain } from '../../src/shared/terrain';
import { wornBy } from '../../src/shared/unitLooks';
import { flagSpecOf } from '../../src/app/flagStore';
import { contentOf } from '../../src/sim/content';
import { cellOf } from '../../src/sim/data/terrain';
import { UNITS_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { destroyFormation, elementIndex, equipFormation } from '../../src/sim/systems/elements';
import { gameBattles, handedBattle, type BattleNames } from '../../src/sim/systems/gameBattle';
import { orderMove } from '../../src/sim/systems/movement';
import { declareWar } from '../../src/sim/systems/war';
import { grantTechs, techMask } from '../../src/sim/tech';
import { applyCommand } from '../../src/sim/tick';
import type { War } from '../../src/sim/wars';
import type { World } from '../../src/sim/world';
import { hatsIn } from '../../src/worker/hats';
import { battleTables } from '../../src/worker/server';
import { loadAssets } from '../../tools/headless/assets';
import { BattleBook } from '../helpers/battleInvariants';
import { diploBreaks, type DiploCase } from '../helpers/diploInvariants';
import { beforeTaken, handedBreaks, takenBreaks } from '../helpers/randomHands';
import { id1805, id1848, tag1805, tag1848 } from '../helpers/risingInvariants';

/** Two brigades of the line: eighteen balls a side. */
const LINE = 'line_brigade*2';
const field = (seed: number, plan: Plan, tags: [string, string] = ['FRA', 'HAB']): Battle => {
  const b = newBattle(landOf('ridge', seed), tags, BATTLE_GROUP, seed, { weather: 'clear', ...plan });
  b.sides[0].ai = true;
  return b;
};
const armies = (west = LINE, east = LINE): Plan => ({ forces: [parseForces(west, 1), parseForces(east, 101)] });
/** The hour of a battle's first volley. */
const opened = new WeakMap<Battle, number>();
function fight(b: Battle, hours = 1200): Battle {
  for (let h = 0; h < hours && !resultOf(b)?.final; h++) {
    thinkSide(b, 0);
    thinkSide(b, 1);
    stepBattle(b, 1);
    if (b.lastFire >= 0 && !opened.has(b)) opened.set(b, b.lastFire);
  }
  return b;
}

describe('the arms of 1805 and 1848 on the field', () => {
  it('fire and break by the game\'s own figures for a battle of the time', () => {
    for (const w of [w1805, w1848]) {
      expect(w.battles.fire).toBe(POWDER_FIRE);
      expect(w.battles.lossToBreak).toBe(POWDER_LOSS_TO_BREAK);
    }
  });

  it('are the game\'s units, every one of them and none of 1938\'s, each with a model of the time', () => {
    expect(POWDER_UNITS).toEqual(landJson.types.map((u) => u.id));
    expect(POWDER_UNITS.filter((u) => (UNITS as readonly string[]).includes(u))).toEqual([]);
    for (const u of POWDER_UNITS) {
      const r = unitRule(u);
      expect(r.powder, u).toBe(true);
      expect(Object.values(POWDER_LOOK), u).toContain(r.look);
      expect(['foot', 'horse', 'fieldGun'], u).toContain(r.model);
      expect(r.breaks).toBe(POWDER_LOSS_TO_BREAK);
    }
    for (const u of UNITS) expect([unitRule(u).powder, unitRule(u).breaks > POWDER_LOSS_TO_BREAK], u).toEqual([false, true]);
    expect(BICORNES_1805).toEqual(UNITS_1805.filter((u) => u.look === 'bicorne').map((u) => u.id));
  });

  it('wear on the field what they wear on the map: every nation of both worlds, year by year, and each hat has its model', () => {
    const look = (world: '1805' | '1848', tag: string, year: number, unit = 'line_infantry'): string => powderLook(unit, world, wornIn(world, tag, year));
    expect(['FRA', 'HAB', 'RUE', 'BAV', 'OTT'].map((t) => look('1805', t, 1805))).toEqual(['line-foot-bicorne', 'line-foot-crested', 'line-foot', 'line-foot-crested', 'line-foot-cap']);
    expect([look('1805', 'FRA', 1807), look('1805', 'FRA', 1805, 'light_infantry'), look('1805', 'FRA', 1805, 'militia')]).toEqual(['line-foot', 'line-foot', 'militia']);
    expect(['PRE', 'HAB', 'RUE', 'BAV', 'OTT', 'PSA'].map((t) => look('1848', t, 1850))).toEqual(['line-foot-spiked', 'line-foot', 'line-foot-spiked', 'line-foot-crested', 'line-foot-fez', 'mountaineer']);
    expect([look('1848', 'RUE', 1857), look('1848', 'OTT', 1850, 'militia'), look('1848', 'PRE', 1850, 'militia'), look('1848', 'PRE', 1850, 'line_cavalry')]).toEqual(['line-foot', 'line-foot-fez', 'militia', 'cavalry']);
    for (const world of ['1805', '1848'] as const) {
      const content = contentOf(world);
      for (let year = Number(world); year < Number(world) + 12; year++) {
        const of = hatsIn(content, year);
        content.nations.forEach((n, i) => {
          for (const u of content.rules!.units) if (POWDER_UNITS.includes(u.id)) expect(powderLook(u.id, world, wornIn(world, n.tag, year)), `${n.tag}, ${u.id}, ${year}`).toBe(POWDER_LOOK[wornBy(u.look, of(i + 1))!]);
        });
      }
    }
    // 1938 has no such hats, and a battle of no world is fought in what the units wear.
    expect([wornIn(undefined, 'PRE', 1850), powderLook('line_infantry')]).toEqual([undefined, 'line-foot']);
    expect(Object.values(POWDER_LOOK).filter((m) => !(m in manifestJson.models))).toEqual([]);
  });

  it('reach as they did: horse to a sabre\'s length, a musket less than a light one, a battery twice as far and more', () => {
    const reach = (u: string): number => unitRule(u).range;
    expect(reach('line_cavalry')).toBeLessThan(reach('line_infantry'));
    expect(reach('line_infantry')).toBeLessThan(reach('light_infantry'));
    expect(reach('field_guns')).toBeGreaterThan(2 * reach('line_infantry'));
    // Foot of 1938 fires farther than any musket.
    for (const u of POWDER_UNITS) if (unitRule(u).model === 'foot') expect(reach(u), u).toBeLessThanOrEqual(unitRule('infantry').range + 0.5);
  });

  it('go in every formation the game has of them, with its men', () => {
    for (const t of templatesJson.templates) {
      const [f] = parseForces(t.id, 1);
      expect(f!.elements.map((e) => e.unit)).toEqual(t.elements.map((e) => e.type));
      const b = field(1, armies(t.id, t.id));
      const men = t.elements.reduce((s, e) => s + e.count * unitRule(e.type).size * unitRule(e.type).menPerUnit, 0);
      expect(b.sides[0].menStart / men, t.id).toBeGreaterThan(0.9);
      expect(b.sides[0].menStart / men, t.id).toBeLessThan(1.1);
    }
  });
});

describe('a battle of them', () => {
  it('a regiment is off the field with nine in ten of its men on their feet, and those are its formation\'s', () => {
    const b = fight(field(3, armies()));
    const broke = b.elements.filter((e) => e.out);
    expect(broke.length).toBeGreaterThan(5);
    for (const e of broke) expect(e.units / e.rule.size, `${e.rule.id} ${e.id}`).toBeGreaterThan(0.75);
    // Of what a formation came with it has lost what its balls lost, those that broke too, and no more.
    for (const f of resultOf(b)!.formations) {
      const mine = b.elements.filter((e) => e.formation === f.id);
      const least = Math.min(...mine.map((e) => e.units / e.rule.size));
      expect(f.lost, `formation ${f.id}`).toBeGreaterThan(0);
      expect(f.lost / f.men, `formation ${f.id}`).toBeLessThanOrEqual(1 - least + 0.01);
    }
    for (const s of [0, 1] as const) {
      const lost = resultOf(b)!.formations.filter((f) => f.side === s).reduce((n, f) => n + f.lost, 0);
      expect(b.sides[s].fallen / lost).toBeGreaterThan(0.9);
      expect(b.sides[s].fallen / lost).toBeLessThan(1.1);
    }
  });

  /** Who won the battles fought below, two to a case, and how many hours of the field each went on from its first volley: judged in the cases after them. */
  const won = new Map<string, 0 | 1>();
  const lasted: number[] = [];
  const wonOf = (names: readonly string[]): (0 | 1)[] => names.map((n) => {
    const s = won.get(n);
    if (s === undefined) throw new Error(`the battle "${n}" has not been fought: run the cases before this one too`);
    return s;
  });

  it.each([[1, 2], [3, 4], [5, 6], [7, 8]])('ends within some days, the beaten with most of their men (seeds %i and %i)', (...seeds) => {
    for (const seed of seeds) {
      const b = fight(field(seed, armies()));
      const r = resultOf(b);
      expect(r?.final, `seed ${seed}`).toBe(true);
      won.set(`alike ${seed}`, r!.winner);
      lasted.push(b.over!.hour - opened.get(b)!);
      for (const s of [0, 1] as const) {
        const fs = r!.formations.filter((f) => f.side === s);
        const share = fs.reduce((n, f) => n + f.lost, 0) / fs.reduce((n, f) => n + f.men, 0);
        expect(share, `seed ${seed}, side ${s}`).toBeGreaterThan(0);
        expect(share, `seed ${seed}, side ${s}`).toBeLessThan(0.3);
      }
    }
  });

  it('goes on long enough to be led: two minutes of the page and more from the first volley, as one of 1938 does', () => {
    // (An hour of the field is two thirds of a second. With a volley's whole harm the middle one of these took some fifty.)
    expect(lasted.length, 'the battles of the cases before this one').toBe(8);
    const middle = [...lasted].sort((a, b) => a - b)[4]!;
    expect(middle).toBeGreaterThan(180);
    expect(middle).toBeLessThan(400);
  });

  it('of two armies alike neither always wins', () => {
    expect(new Set(wonOf([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => `alike ${seed}`))).size).toBe(2);
  });

  it.each([1, 2, 3, 4])('is fought by better men on the one side, then on the other (seed %i)', (seed) => {
    for (const s of [0, 1] as const) {
      const r = resultOf(fight(field(seed, { ...armies(), worth: s === 0 ? [1.4, 1] : [1, 1.4] })));
      expect(r?.final).toBe(true);
      won.set(`better ${seed} on ${s}`, r!.winner);
    }
  });

  it('is won by the better men more often than not, though they are no more, on whichever side they are', () => {
    // (Were it nothing to the fight, each of the four would end the same both times, and the better men had won one of two.)
    const theirs = ([0, 1] as const).flatMap((s) => wonOf([1, 2, 3, 4].map((seed) => `better ${seed} on ${s}`)).filter((w) => w === s));
    expect(theirs.length).toBeGreaterThanOrEqual(6);
  });

  it('horse is at home in the open, as tanks are, and slow in a wood', () => {
    const horse = unitRule('line_cavalry');
    expect(horse.rides).toBe(true);
    expect(unitRule('line_infantry').rides).toBe(false);
    expect(enterHours(horse, FieldTerrain.plains)).toBeLessThan(enterHours(unitRule('line_infantry'), FieldTerrain.plains));
    expect(enterHours(horse, FieldTerrain.plains)).toBeLessThan(enterHours(horse, FieldTerrain.forest));
  });

  it('horse rides at a battery in its reach before foot in order, and at foot half broken before foot that is fresh', () => {
    /** Of eight squadrons on open ground, each with two enemies as far off to either hand of it, how many go to the first; `org`: that one's. */
    const to = (first: string, second: string, org = 1): number => {
      const land = landOf('marsh', 1);
      let went = 0;
      for (const [x, y] of [[-4, -10], [-4, -9], [-3, -9], [-4, -8]] as const) {
        for (const up of [1, -1]) {
          const b = newBattle(land, ['FRA', 'HAB'], BATTLE_GROUP, 1, { weather: 'clear', forces: [parseForces('line_cavalry', 1), [...parseForces(first, 101), ...parseForces(second, 102)]] });
          const [e, one, other] = b.elements as [Battle['elements'][number], Battle['elements'][number], Battle['elements'][number]];
          [e.x, e.y, one.x, one.y, other.x, other.y] = [x - 1.5, y, x + 1, y + 2 * up, x + 1, y - 2 * up];
          one.org = org;
          thinkSide(b, 0);
          const goal = e.goal!;
          if (Math.hypot(goal.x - one.x, goal.y - one.y) < Math.hypot(goal.x - other.x, goal.y - other.y)) went++;
        }
      }
      return went;
    };
    expect(to('field_guns', 'line_infantry')).toBe(8);
    expect(to('line_infantry', 'line_infantry', 0.5)).toBe(8);
    // Of two alike it has no favourite.
    expect(to('line_infantry', 'line_infantry')).toBeLessThan(8);
  });

  it('the beaten are run down with a volley\'s whole harm, or they would all get away', () => {
    const b = field(5, { forces: [parseForces('line_cavalry', 1), parseForces('line_infantry', 101)] });
    const [e, t] = b.elements as [Battle['elements'][number], Battle['elements'][number]];
    [t.x, t.y] = [e.x + 1, e.y];
    const led = volley(b, e, t);
    b.pursuit = true;
    expect(volley(b, e, t) / led).toBeCloseTo(5, 6);
  });

  it('a volley of 1938 does the harm it did', () => {
    const b = field(5, { forces: [parseForces('infantry', 1), parseForces('infantry', 101)] }, ['FRA', 'GER']);
    const [e, t] = b.elements as [Battle['elements'][number], Battle['elements'][number]];
    [t.x, t.y] = [e.x + 1, e.y];
    // Of a battalion's men, by one volley of another's (the same before the arms of powder came: ADR-1461).
    expect(volley(b, e, t) / t.rule.size).toBeCloseTo(0.0038079778748858, 12);
  });

  it('rain spoils a third of the muskets\' fire, and a sabre\'s not at all', () => {
    const shot = (unit: string, weather: 'clear' | 'rain'): number => {
      const b = field(5, { forces: [parseForces(unit, 1), parseForces(unit, 101)], weather });
      const [e, t] = b.elements as [Battle['elements'][number], Battle['elements'][number]];
      [t.x, t.y] = [e.x + 1, e.y];
      return volley(b, e, t);
    };
    expect(shot('line_infantry', 'rain') / shot('line_infantry', 'clear')).toBeCloseTo(0.65, 5);
    expect(shot('line_cavalry', 'rain') / shot('line_cavalry', 'clear')).toBeCloseTo(1, 5);
  });
});

/** The plain before Novara (1848), or by Ulm (1805): two powers at war, their armies in contact, nobody else in the field, no AI. */
const WORLDS = {
  '1848': { id: id1848, tag: tag1848, a: 'HAB', b: 'SRD', at: [8.6, 45.4] },
  '1805': { id: id1805, tag: tag1805, a: 'FRA', b: 'HAB', at: [10, 48.5] },
} as const;
interface Staged { sim: Sim; w: World; war: War; ours: number[]; theirs: number[]; tagOf: (n: number) => string }
/** `ours` and `theirs` formations of `template`, some hours into their fight. */
function staged(scenario: '1805' | '1848', ours: number, theirs: number, template = 'line_division', hours = 3): Staged {
  const { id, tag, a, b, at } = WORLDS[scenario];
  const { w: W, h: H } = geometryOf(scenario, 'M');
  const [x, y] = cellOf(at[0], at[1], W, H).map(Math.floor) as [number, number];
  const sim = new Sim({ scenario, seed: 4, assets: loadAssets(scenario, 'M'), options: { size: 'M' } });
  const w = sim.world;
  w.risings = null;
  w.settings.aiEnabled = false;
  for (const f of w.formations.ids()) destroyFormation(w, f);
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) w.cells.terrain[(y + dy) * W + x + dx] = Terrain.Plains;
  for (const war of [...w.wars.list]) w.wars.end(war);
  const war = declareWar(w, id(a), id(b))!;
  for (const s of [0, 1] as const) war.sides[s] = war.sides[s].slice(0, 1);
  w.wars.changed();
  const t = w.rules!.templates.findIndex((q) => q.id === template);
  const stand = (n: number, count: number, cx: number): number[] => Array.from({ length: count }, () => {
    const f = w.formations.create();
    const c = w.formations.cols;
    [c.nation[f], c.template[f], c.x[f], c.y[f], c.supply[f], c.org[f]] = [n, t, cx + 0.5, y + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
  const them = stand(id(b), theirs, x);
  const us = stand(id(a), ours, x + 1);
  sim.step(hours, (z) => void (z.out.fires.length = 0));
  return { sim, w, war, ours: us, theirs: them, tagOf: tag };
}
const handed = ({ w, ours, tagOf }: Staged): GameBattle => withoutLate(handedBattle(w, ours[0]!, { tagOf, ...battleTables(w)! })!);
/** The battle on the field, fought by the two AIs to its end; the first side gives it up at once with `yields`. */
function byHand(g: GameBattle, yields = -1): Battle {
  const plan = planOf(g);
  const f = fieldOf(plan.spec);
  const b = newBattle(landOf(f.map, plan.seed), plan.tags as [string, string], BATTLE_GROUP, plan.seed, {
    forces: plan.forces, air: plan.air, weather: 'clear', ...(plan.worth ? { worth: plan.worth } : {}), ...(f.battle === 'meeting' ? {} : { defender: f.battle === 'defend' ? 0 : 1 }),
  });
  b.sides[0].ai = true;
  if (yields >= 0) concede(b, yields as 0 | 1);
  return fight(b);
}
const news = (w: World): number[] => w.history.rows.filter((_, i) => i % 6 === 1);

describe('a battle of the game\'s, of 1805 or 1848', () => {
  it('is handed over by its own world\'s names, with what its men are worth and its flags at hand', () => {
    for (const scenario of ['1805', '1848'] as const) {
      const s = staged(scenario, 3, 3);
      expect(gameBattles(s.w)).toHaveLength(1);
      const g = handed(s);
      expect(g.world).toBe(scenario);
      expect(g.sides.map((x) => x.tag)).toEqual([WORLDS[scenario].a, WORLDS[scenario].b]);
      for (const side of g.sides) {
        expect(side.formations.map((f) => f.template)).toEqual(['line_division', 'line_division', 'line_division']);
        expect(flagSpecOf(side.tag), side.tag).toBeDefined();
      }
      // The Grande Armée of 1805 is worth more than anybody's; in 1848 no army is.
      expect(g.sides.map((x) => (x.worth ?? 1) > 1)).toEqual([scenario === '1805', false]);
      const plan = planOf(battleOfAddress(addressOf(g))!);
      expect(plan.world).toBe(scenario);
      expect(plan.worth).toEqual(g.sides.map((x) => x.worth ?? 1));
      expect(plan.forces.map((f) => f.reduce((n, x) => n + x.elements.length, 0))).toEqual(g.sides.map((x) => x.formations.reduce((n, f) => n + f.elements.length, 0)));
    }
  });

  it('calls a state as a list of the game does: Austria, and not the Austrian Empire; one of 1938 by its own name', () => {
    nameNation('HAB', 'nation.HAB', true);
    nameNation('PAP', 'nation.PAP', true);
    nameNation('BAV', 'nation.BAV', true);
    expect(['HAB', 'PAP', 'BAV'].map(nationName)).toEqual(['Austria', 'Papal States', 'Bavaria']);
    nameNation('HAB', 'nation.HAB');
    expect(nationName('HAB')).toBe('Austrian Empire');
    nameNation('HAB', '=The Danube', true);
    expect(nationName('HAB')).toBe('The Danube');
  });

  it('is worth on the page what it is in the game, with the newest arms against the oldest too', () => {
    const s = staged('1848', 3, 3);
    grantTechs(s.w, id1848('HAB'), techMask(s.w.rules!.techs.flatMap((t, i) => (t.arm === 'foot' || t.arm === 'guns' ? [i] : []))));
    const g = handed(s);
    expect(g.sides[0].worth).toBeGreaterThan(2.5);
    expect(g.sides[1].worth ?? 1).toBe(1);
    expect(planOf(battleOfAddress(addressOf(g))!).worth).toEqual([g.sides[0].worth, 1]);
  });

  it('comes back as the game decides it: the losses taken, the beaten army gone back together for days, the war and the news with it', () => {
    const s = staged('1848', 4, 4);
    const { w, war, ours, theirs } = s;
    const c = w.formations.cols;
    expect(w.battles.majors).toHaveLength(1);
    const g = handed(s);
    const b = byHand(g);
    const r = resultOf(b)!;
    expect(r.final).toBe(true);
    const [won, lost] = r.winner === 0 ? [ours, theirs] : [theirs, ours];
    const before = [...won, ...lost].map((f) => c.strength[f]!);
    expect(applyCommand(w, resultCommand(g, ours[0]!, r))).toBe(Refusal.None);
    expect(w.battles.majors).toEqual([]);
    expect(news(w).slice(-2)).toEqual([EventKind.MajorBattleEnded, EventKind.BattleToll]);
    const rules = w.warfare!.battles;
    for (const f of lost) {
      expect(c.retreat[f], `beaten ${f}`).toBe(rules.hours);
      expect(c.org[f]).toBeLessThanOrEqual(rules.order + 1e-6);
    }
    for (const f of won) expect(c.retreat[f], `winner ${f}`).toBe(0);
    expect([...won, ...lost].every((f, i) => c.strength[f]! < before[i]!)).toBe(true);
    // One army of the war's one beaten: the whole of it, or as good as.
    expect(war.routs![r.winner === 0 ? war.sides.findIndex((x) => x.includes(c.nation[theirs[0]!]!)) : war.sides.findIndex((x) => x.includes(c.nation[ours[0]!]!))]).toBeGreaterThan(0.9);
    // Fought: not handed over again, and the world goes on from it.
    expect(handedBattle(w, ours[0]!, { tagOf: s.tagOf, ...battleTables(w)! })).toBeNull();
    s.sim.step(24, (z) => void (z.out.fires.length = 0));
  });

  it('given up at once costs the stragglers alone; a skirmish\'s beaten fall back each by itself', () => {
    const s = staged('1848', 3, 3);
    const c = s.w.formations.cols;
    const before = s.ours.map((f) => c.strength[f]!);
    const g = handed(s);
    expect(applyCommand(s.w, resultCommand(g, s.ours[0]!, resultOf(byHand(g, 0))!))).toBe(Refusal.None);
    s.ours.forEach((f, i) => {
      expect(c.retreat[f]).toBe(s.w.warfare!.battles.hours);
      expect(1 - c.strength[f]! / before[i]!, `formation ${f}`).toBeCloseTo(s.w.warfare!.battles.taken, 1);
    });
    // Two brigades: no battle by the rules of the time.
    const small = staged('1848', 1, 1, 'line_brigade');
    expect(small.w.battles.majors).toEqual([]);
    const h = handed(small);
    const told = news(small.w).length;
    const d = small.w.formations.cols;
    const men = d.strength[small.ours[0]!]!;
    expect(applyCommand(small.w, resultCommand(h, small.ours[0]!, resultOf(byHand(h, 0))!))).toBe(Refusal.None);
    expect(d.retreat[small.ours[0]!]).toBeGreaterThan(0);
    expect(d.strength[small.ours[0]!]).toBe(men);
    expect(news(small.w).slice(told)).not.toContain(EventKind.MajorBattleEnded);
  });

  it('beaten with no ground to go back to, one stands where it is: its march at the enemy is over', () => {
    for (const shut of [false, true]) {
      const s = staged('1848', 1, 1, 'line_brigade');
      const [us, them] = [s.ours[0]!, s.theirs[0]!];
      const c = s.w.formations.cols;
      expect(orderMove(s.w, us, c.x[them]!, c.y[them]!)).toBe(true);
      // Shut in: not a cell of the country about the two is its side's.
      if (shut) {
        const { w: W, controller } = s.w.cells;
        for (let dy = -14; dy <= 14; dy++) for (let dx = -14; dx <= 14; dx++) {
          const k = (Math.floor(c.y[us]!) + dy) * W + Math.floor(c.x[us]!) + dx;
          if (controller[k] !== 0) controller[k] = c.nation[them]!;
        }
      }
      const g = handed(s);
      expect(applyCommand(s.w, resultCommand(g, us, resultOf(byHand(g, 0))!))).toBe(Refusal.None);
      expect([c.retreat[us]! > 0, c.moving[us], s.w.paths.has(us)], shut ? 'shut in' : 'with a way back').toEqual(shut ? [false, 0, false] : [true, 1, true]);
    }
  });

  it('with the rest of its army standing by in order, one part of it beaten by hand does not lose the battle', () => {
    const s = staged('1848', 3, 3);
    // Six more divisions of ours behind the field: of its army, in no contact.
    const c = s.w.formations.cols;
    const t = c.template[s.ours[0]!]!;
    const by = Array.from({ length: 6 }, () => {
      const f = s.w.formations.create();
      [c.nation[f], c.template[f], c.x[f], c.y[f], c.supply[f], c.org[f]] = [c.nation[s.ours[0]!]!, t, c.x[s.ours[0]!]! + 3, c.y[s.ours[0]!]!, 1, 1];
      equipFormation(s.w, f, t);
      return f;
    });
    const g = handed(s);
    expect(new Set(g.sides[0].formations.map((f) => f.id))).toEqual(new Set(s.ours));
    const men = s.ours.map((f) => c.strength[f]!);
    expect(applyCommand(s.w, resultCommand(g, s.ours[0]!, resultOf(byHand(g, 0))!))).toBe(Refusal.None);
    expect(s.w.battles.majors).toHaveLength(1);
    expect(news(s.w)).not.toContain(EventKind.MajorBattleEnded);
    s.ours.forEach((f, i) => expect([c.retreat[f]! > 0, c.strength[f]], `formation ${f}`).toEqual([true, men[i]]));
    for (const f of by) expect(c.retreat[f]).toBe(0);
  });
});

describe('the checker of battles by hand, red with each rule out', () => {
  const names = (s: Staged): BattleNames => ({ tagOf: s.tagOf, ...battleTables(s.w)! });
  /** What the checker says of the staged battle as handed over, changed by `change`. */
  const said = (change: (g: GameBattle, s: Staged) => void = () => {}): string[] => {
    const s = staged('1848', 3, 3);
    const g = handed(s);
    change(g, s);
    return handedBreaks(s.w, g, names(s));
  };
  /** And of what the world has made of it, changed by `change` after: the first side beaten, all but the first of its formations broken, or as `result` has it. */
  const took = (change: (s: Staged, given: { id: number; retreats: boolean }[]) => void = () => {}): string[] => {
    const s = staged('1848', 3, 3);
    const g = handed(s);
    const given = g.sides.flatMap((side, k) => side.formations.map((f) => ({ id: f.id, arrived: true, org: 0.3, retreats: k === 0, elements: f.elements.map((e) => ({ unit: e.unit, strength: e.strength - 1 })) })));
    const was = beforeTaken(s.w);
    expect(applyCommand(s.w, resultCommand(g, s.ours[0]!, { formations: given, wings: [] }))).toBe(Refusal.None);
    change(s, given);
    return [...new Set(takenBreaks(s.w, g, s.ours[0]!, given, was, names(s)).map((l) => l.split(':')[0]!))];
  };

  it('has nothing to say of a battle as the game hands it over and takes it back', () => {
    expect(said()).toEqual([]);
    expect(took()).toEqual([]);
  });

  it('nobody on a side; states at peace; a formation twice; men it has not; a kind with no ball; another worth', () => {
    expect(said((g) => void (g.sides[1].formations = []))[0]).toMatch(/nobody on a side/);
    expect(said((_, s) => void s.w.wars.end(s.war))[0]).toMatch(/at peace/);
    expect(said((g) => void g.sides[0].formations.push(g.sides[0].formations[0]!))[0]).toMatch(/twice/);
    expect(said((g) => void (g.sides[0].formations[0]!.elements[0]!.strength += 1))[0]).toMatch(/and it has/);
    expect(said((g) => void (g.sides[0].formations[0]!.elements[0]!.unit = 'infantry')).join()).toMatch(/and it has/);
    expect(said((g) => void (g.sides[0].formations[0]!.elements[0]!.unit = 'dragon')).some((l) => /no ball for/.test(l))).toBe(true);
    expect(said((g) => void (g.sides[1].worth = 1.5))[0]).toMatch(/worth/);
  });

  it('a loss not taken, or order gained; one that broke and marches on, or that stood and goes back; a lost battle told as won, or with no toll', () => {
    expect(took((s) => void (s.w.elements.cols.strength[(elementIndex(s.w).get(s.ours[0]!) ?? [])[0]!]! += 1))).toEqual(['taken']);
    expect(took((s) => void (s.w.formations.cols.org[s.theirs[0]!] = 1.5))).toEqual(['taken']);
    expect(took((s) => void ([s.w.formations.cols.retreat[s.ours[1]!], s.w.formations.cols.moving[s.ours[1]!]] = [0, 1]))).toEqual(['broke']);
    const end = (s: Staged): number => s.w.out.events.lastIndexOf(EventKind.MajorBattleEnded);
    expect(took((s) => void (s.w.out.events[end(s) + 2] = s.w.formations.cols.nation[s.ours[0]!]!))).toEqual(['told']);
    expect(took((s) => void s.w.out.events.splice(end(s) + 5, 6))).toEqual(['told']);
    // With no end told there are no stragglers of a beaten army, and whoever did not break has no reason to go back.
    expect(took((s) => { s.w.out.events.length = 0; s.w.formations.cols.retreat[s.theirs[0]!] = 5; })).toEqual(['taken', 'broke']);
    expect(took((s) => { const l = s.w.battleLosses; for (const f of [...s.ours, ...s.theirs]) s.w.formations.cols.retreat[f] = 0; l.push(s.ours[0]!, s.theirs[0]!, 1); })).toContain('again');
  });

  it('the end of the battle judged as it is told: a beaten formation with more order than the beaten are left', () => {
    for (const order of [false, true]) {
      const s = staged('1848', 3, 3);
      const book = new BattleBook(tag1848);
      const g = handed(s);
      s.w.out.events.length = 0;
      book.open(s.w);
      expect(applyCommand(s.w, resultCommand(g, s.ours[0]!, resultOf(byHand(g, 0))!))).toBe(Refusal.None);
      if (order) s.w.formations.cols.org[s.ours[1]!] = 0.5;
      const told = book.check(s.w, s.w.out.events, true);
      expect(told.map((l) => l.split(':')[0])).toEqual(order ? ['beaten'] : []);
    }
  });

  it('plays on for sixty days of 1805 with a battle by hand every other day, and no rule is broken', () => {
    const c: DiploCase = { seed: 3, world: '1805', size: 'S', diplomacy: 'scenario', days: 60, probeDays: [], perKind: 0, battles: {} };
    expect(diploBreaks(c)).toEqual([]);
    expect(c.battles!.told!.handed).toBeGreaterThan(3);
    expect(c.battles!.told!.decided).toBeGreaterThan(0);
  });
});
