/**
 * A sea battle of the world as data, and its result from the battle diorama back in the world (ADR-1292):
 * `gameSeaBattleOf` (`src/sim/systems/gameSeaBattle.ts`) and the command `seaBattleResult`
 * (`src/sim/seaBattleResult.ts`), on fleets set down in the open Atlantic of a 1938 world.
 */
import { describe, expect, it } from 'vitest';
import { finiteCommand, inRange, Refusal, type SeaBattleResultCommand } from '../../src/shared/commands';
import { seaResultCommand, seaSummaryOf, seaTurned, type GameSeaBattle } from '../../src/shared/gameSeaBattle';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938, TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { elementIndex, equipFormation } from '../../src/sim/systems/elements';
import { gameSeaBattleOf, gameSeaBattles } from '../../src/sim/systems/gameSeaBattle';
import { BREAK_HOURS } from '../../src/sim/systems/navalCombat';
import { declareWar } from '../../src/sim/systems/war';
import { applyCommand } from '../../src/sim/tick';
import { navOf, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';
import { withoutTraits } from '../helpers/sim1938';

const { w: W } = SIZE_1938;
const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const template = (t: string): number => TEMPLATES_1938.findIndex((x) => x.id === t);
const GER = id('GER');
const ENG = id('ENG');
const tagOf = (n: number): string => TAGS_1938[n - 1] ?? `N${n}`;
const names = { tagOf, templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 };

function fleet(world: World, nation: number, tpl: string, x: number, y: number): number {
  const f = world.formations;
  const fid = f.create();
  f.cols.nation[fid] = nation;
  f.cols.x[fid] = x;
  f.cols.y[fid] = y;
  f.cols.template[fid] = template(tpl);
  f.cols.supply[fid] = 1;
  f.cols.org[fid] = 1;
  equipFormation(world, fid, template(tpl));
  expect(world.afloat(fid)).toBe(true);
  return fid;
}

/** Germany at war with the United Kingdom, the AI off; a British battle squadron and destroyers 20 km from a German battle squadron in the open Atlantic, an hour into their battle. */
function met(): { sim: Sim; world: World; bb: number; dd: number; ger: number; g: GameSeaBattle } {
  const sim = new Sim({ scenario: '1938', seed: 4302, assets: assets1938(W) });
  const world = sim.world;
  world.settings.aiEnabled = false;
  withoutTraits(world, GER, ENG);
  expect(declareWar(world, GER, ENG, true)).not.toBeNull();
  const [cx, cy] = cellOf(-32, 47, W, SIZE_1938.h).map(Math.floor) as [number, number];
  const kx = navOf(world).grid.kx[cy]!;
  const bb = fleet(world, ENG, 'battle_squadron', cx + 0.5, cy + 0.5);
  const dd = fleet(world, ENG, 'destroyer_flotilla', cx + 0.5, cy + 0.5 + 2 / kx);
  const ger = fleet(world, GER, 'battle_squadron', cx + 0.5 + 20 / kx, cy + 0.5);
  sim.step(1);
  const g = gameSeaBattleOf(world, bb, names)!;
  expect(g).not.toBeNull();
  return { sim, world, bb, dd, ger, g };
}

/** The result that leaves every ship as it is, no fleet breaking off. */
const asIs = (g: GameSeaBattle, winner: 0 | 1 = 0): { winner: 0 | 1; fleets: { id: number; breaks: boolean; ships: { e: number; ships: number; wound: number }[] }[] } => ({
  winner, fleets: g.sides.flatMap((s) => s.fleets.map((f) => ({ id: f.id, breaks: false, ships: f.ships.map((x) => ({ e: x.e, ships: x.ships, wound: x.wound })) }))),
});

describe('a sea battle of the world as data, and its result back in the world (ADR-1292)', () => {
  it('reads the battle a fleet is in and changes nothing: its fleets by side, each ship an element, the asker\'s side first', () => {
    const { sim, world, bb, dd, ger, g } = met();
    const before = sim.hash();
    const again = gameSeaBattleOf(world, bb, names)!;
    expect(sim.hash()).toBe(before);
    expect(again).toEqual(g);
    expect(JSON.parse(JSON.stringify(g))).toEqual(g);
    expect(g.sea).toBe(true);
    expect(g.tick).toBe(world.tick);
    expect(g.sides[0].tag).toBe('ENG');
    expect(g.sides[1].tag).toBe('GER');
    expect(g.sides[0].fleets.map((f) => f.id)).toEqual([bb, dd].sort((a, b) => a - b));
    expect(g.sides[1].fleets.map((f) => f.id)).toEqual([ger]);
    const ec = world.elements.cols;
    const index = elementIndex(world);
    for (const f of g.sides.flatMap((s) => s.fleets)) {
      const live = index.get(f.id)!.filter((e) => ec.strength[e]! > 0);
      expect(f.ships.map((s) => s.e)).toEqual(live);
      for (const s of f.ships) {
        expect(s.unit).toBe(UNIT_IDS_1938[ec.unit[s.e]!]);
        expect(s.ships).toBe(ec.strength[s.e]);
        expect(s.wound).toBe(ec.wound[s.e]);
      }
      expect(f.came).toBeGreaterThanOrEqual(f.ships.length);
      expect(f.km).toBeGreaterThan(0);
      expect(f.km).toBeLessThan(40);
    }
    expect(g.range).toBeGreaterThan(0);
    // Asked of the other side's fleet it is the same battle the other way about.
    const theirs = gameSeaBattleOf(world, ger, names)!;
    expect(theirs.sides[0].tag).toBe('GER');
    expect(theirs.sides[0].fleets).toEqual(g.sides[1].fleets);
    expect(seaTurned(theirs).sides).toEqual(g.sides);
    // The world's sea battles, one of each.
    expect(gameSeaBattles(world).map((b) => b.fleet)).toEqual([Math.min(bb, dd, ger)]);
    // A fleet in no battle, a land formation: none.
    world.formations.forEach((f) => {
      if (!world.seaBattles.some((r) => r.fleets.includes(f))) expect(gameSeaBattleOf(world, f, names) === null || !world.isFleet(f)).toBe(true);
    });
    let land = 0;
    world.formations.forEach((f) => {
      if (land === 0 && !world.isFleet(f) && !world.isWing(f)) land = f;
    });
    expect(gameSeaBattleOf(world, land, names)).toBeNull();
    expect(sim.hash()).toBe(before);
  });

  it('refused, and nothing changed: at another tick, of a fleet in no battle, naming a fleet or a ship that is not in it', () => {
    const { sim, world, bb, g } = met();
    const good = seaResultCommand(g, bb, asIs(g));
    expect(finiteCommand(good) && inRange(good, world.cells.w, world.cells.h)).toBe(true);
    const before = sim.hash();
    const battles = world.seaBattles.length;
    expect(applyCommand(world, { ...good, tick: world.tick - 1 })).toBe(Refusal.NoSuch);
    let idle = 0;
    world.formations.forEach((f) => {
      if (idle === 0 && world.isFleet(f) && !world.seaBattles.some((r) => r.fleets.includes(f))) idle = f;
    });
    expect(idle).toBeGreaterThan(0);
    expect(applyCommand(world, { ...good, id: idle })).toBe(Refusal.NoSuch);
    expect(applyCommand(world, { ...good, fleets: [...good.fleets, { id: idle, breaks: true, ships: [] }] })).toBe(Refusal.NoSuch);
    const foreign = elementIndex(world).get(idle)![0]!;
    expect(applyCommand(world, { ...good, fleets: good.fleets.map((f, k) => (k === 0 ? { ...f, ships: [...f.ships, { e: foreign, ships: 0, wound: 0 }] } : f)) })).toBe(Refusal.NoSuch);
    expect(sim.hash()).toBe(before);
    expect(world.seaBattles.length).toBe(battles);
    // Not a command at all: a fleet named twice, a wound of a whole ship or more.
    expect(inRange({ ...good, fleets: [...good.fleets, good.fleets[0]!] }, world.cells.w, world.cells.h)).toBe(false);
    const holed: SeaBattleResultCommand = { ...good, fleets: good.fleets.map((f) => ({ ...f, ships: f.ships.map((s) => ({ ...s, wound: 1 })) })) };
    expect(inRange(holed, world.cells.w, world.cells.h)).toBe(false);
  });

  it('ships only go down and wounds only up: a result that gives more than is there leaves what is there', () => {
    const { world, bb, g } = met();
    const ec = world.elements.cols;
    const all = g.sides.flatMap((s) => s.fleets.flatMap((f) => f.ships));
    // An hour of the game's own battle has holed some ship.
    expect(all.some((s) => s.wound > 0)).toBe(true);
    const more = asIs(g);
    for (const f of more.fleets) for (const s of f.ships) Object.assign(s, { ships: s.ships + 3, wound: 0 });
    expect(applyCommand(world, seaResultCommand(g, bb, more))).toBe(Refusal.None);
    for (const s of all) {
      expect(ec.strength[s.e]).toBe(s.ships);
      expect(ec.wound[s.e]).toBe(s.wound);
    }
  });

  it('carried out: the sunk are gone, the holed are holed, the beaten break off, the battle is over and does not begin again', () => {
    const { sim, world, bb, dd, ger, g } = met();
    const ec = world.elements.cols;
    const c = world.formations.cols;
    const result = asIs(g, 0);
    const mine = result.fleets.find((f) => f.id === bb)!;
    const theirs = result.fleets.find((f) => f.id === ger)!;
    // The player loses a ship and has another holed; the enemy loses all but its last, which breaks off.
    mine.ships[0]!.ships = 0;
    mine.ships[1]!.wound = Math.max(mine.ships[1]!.wound, 0.5);
    for (const s of theirs.ships.slice(0, -1)) s.ships = 0;
    theirs.breaks = true;
    const cmd = seaResultCommand(g, bb, result);
    expect(finiteCommand(cmd) && inRange(cmd, world.cells.w, world.cells.h)).toBe(true);
    expect(applyCommand(world, cmd)).toBe(Refusal.None);
    expect(world.seaBattles.length).toBe(0);
    for (const f of [bb, dd, ger]) expect(c.engaged[f]).toBe(0);
    const index = elementIndex(world);
    const live = (f: number): number[] => (index.get(f) ?? []).filter((e) => ec.strength[e]! > 0);
    expect(live(bb).length).toBe(g.sides[0].fleets.find((f) => f.id === bb)!.ships.length - 1);
    expect(live(bb)).not.toContain(mine.ships[0]!.e);
    expect(ec.wound[mine.ships[1]!.e]).toBe(mine.ships[1]!.wound);
    expect(live(dd).length).toBe(g.sides[0].fleets.find((f) => f.id === dd)!.ships.length);
    expect(live(ger)).toEqual([theirs.ships[theirs.ships.length - 1]!.e]);
    // The beaten fleet is on its way off, for as long as the game's own breaking off.
    expect(c.retreat[ger]).toBe(BREAK_HOURS);
    expect(c.retreat[bb]).toBe(0);
    const told = seaSummaryOf(g, result);
    expect(told.sides[0]!.before - told.sides[0]!.left).toBe(1);
    expect(told.sides[1]!.left).toBe(1);
    // The same result again is of no battle.
    expect(applyCommand(world, cmd)).toBe(Refusal.NoSuch);
    // The world steps on, and the fleets do not meet again while the beaten one is breaking off.
    for (let h = 0; h < 6; h++) {
      sim.step(1);
      expect(world.seaBattles.some((r) => r.fleets.includes(ger)), `hour ${h + 1}`).toBe(false);
    }
    expect(world.formations.has(bb)).toBe(true);
  });

  it('a carrier group sunk whole is gone as the game\'s own battle leaves one, and the world steps on', () => {
    const { sim, world, bb, g: first } = met();
    // The battle closed as it stands, a carrier group joins, and the battle found again has it.
    expect(applyCommand(world, seaResultCommand(first, bb, asIs(first)))).toBe(Refusal.None);
    const c = world.formations.cols;
    const cv = fleet(world, ENG, 'carrier_group', c.x[bb]!, c.y[bb]! - 0.05);
    sim.step(1);
    const g = gameSeaBattleOf(world, cv, names)!;
    expect(g).not.toBeNull();
    const handed = g.sides[0].fleets.find((f) => f.id === cv)!;
    expect(handed.ships.some((s) => s.unit === 'carrier')).toBe(true);
    const result = asIs(g, 1);
    const mine = result.fleets.find((f) => f.id === cv)!;
    for (const s of mine.ships) s.ships = 0;
    expect(applyCommand(world, seaResultCommand(g, cv, result))).toBe(Refusal.None);
    expect(world.formations.has(cv)).toBe(false);
    expect(world.seaBattles.length).toBe(0);
    // No wing is left based on a fleet that is no more once the world has stepped.
    sim.step(3);
    for (const [wing, base] of world.wingBase) if (base === -cv) expect(world.formations.has(wing), `wing ${wing}`).toBe(false);
  });

  it('a fleet with no ship left is gone, and a side with nothing left has lost the battle whatever the result says', () => {
    const { world, bb, dd, ger, g } = met();
    const result = asIs(g, 0);
    for (const s of result.fleets.find((f) => f.id === ger)!.ships) s.ships = 0;
    expect(applyCommand(world, seaResultCommand(g, bb, result))).toBe(Refusal.None);
    expect(world.formations.has(ger)).toBe(false);
    expect(world.formations.has(bb) && world.formations.has(dd)).toBe(true);
    expect(world.seaBattles.length).toBe(0);
  });
});
