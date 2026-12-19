/**
 * The game hands the diorama a battle (ADR-1279): the sim's read of a battle of a world (`gameBattleOf`), and
 * what the diorama makes of it (`planOf`), on worlds at war from the checkpoints.
 */
import { describe, expect, it } from 'vitest';
import { thinkSide } from '../../src/app/diorama/ai';
import { addElement, concede, newBattle, resultOf, stepBattle } from '../../src/app/diorama/battle';
import { fieldForces, MAX_BALLS } from '../../src/app/diorama/forces';
import { addressOf, battleOfAddress, FIRST_LIGHT, groundOf, MORE_HILLS, MORE_WOODS, planOf } from '../../src/app/diorama/handover';
import { kindAt } from '../../src/app/diorama/land';
import { EDGES, inland } from '../../src/app/diorama/terrain';
import { Terrain as FieldTerrain } from '../../src/app/diorama/rules';
import { TERRAIN_IDS } from '../../src/shared/terrain';
import { nameNation, nationName } from '../../src/app/diorama/strings';
import { foundedFlag } from '../../src/shared/flagPixels';
import { encodeRuns } from '../../src/shared/mapImport';
import { countryOf, landOf, MAP_NAMES } from '../../src/app/diorama/maps';
import { BATTLE_GROUP, unitRule } from '../../src/app/diorama/rules';
import { fieldOf, isSpecTerrain } from '../../src/app/diorama/spec';
import { leftBySide, summaryOf, type GameBattle } from '../../src/shared/gameBattle';
import { TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { Domain } from '../../src/sim/world';
import { ARRIVE_CAP, fromBeach, gameBattleOf, gameBattles, LEFT_CAP, leftToGame } from '../../src/sim/systems/gameBattle';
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
      expect(plan.spec.stance).toBe(g.holder === null ? (g.landing === undefined ? 'meeting' : g.landing === 0 ? 'attack' : 'defend') : g.holder === 0 ? 'defend' : 'attack');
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
    // The game's summary card counts men as the diorama's end card does (R382, critic run 100: "9,014 of 15,705 men
    // left" on the end card, "8,601 of 15,263 left" on the card a second later): each side's men and men lost.
    const told = summaryOf(g, r);
    expect(told.men).toBe(true);
    for (const s of [0, 1] as const) {
      const fs = r.formations.filter((f) => f.side === s && g.sides[s].formations.some((x) => x.id === f.id && x.arrives === undefined));
      expect(told.sides[s]!.before, `side ${s} before`).toBe(fs.reduce((n, f) => n + f.men, 0));
      expect(told.sides[s]!.before - told.sides[s]!.left, `side ${s} lost`).toBe(fs.reduce((n, f) => n + (f.arrived ? f.lost : 0), 0));
    }
    // Without every formation's men it is the elements' strengths, as before.
    expect(summaryOf(g, { winner: r.winner, formations: r.formations.map(({ men: _m, lost: _l, ...f }) => f) }).men).toBeUndefined();
  }, 300_000);

  it("God Mode's hand in a battle of the game's (R431): what it sets down is no formation's, and its loss is none of theirs", () => {
    const g = battles[battles.length - 1]!;
    const plan = planOf(g);
    const field = fieldOf(plan.spec);
    const make = (): ReturnType<typeof newBattle> => newBattle(landOf(field.map, plan.seed), plan.tags as [string, string], BATTLE_GROUP, plan.seed, { forces: plan.forces, air: plan.air, weather: 'clear', ...(field.battle === 'meeting' ? {} : { defender: field.battle === 'defend' ? 0 : 1 }) });
    // Given up before a shot: no formation lost a man.
    const plain = make();
    concede(plain, 1);
    stepBattle(plain, 1);
    const before = resultOf(plain)!;
    expect(before.formations.every((f) => f.lost === 0)).toBe(true);
    // The same, with a division set down for each side and knocked out: still not a man of any formation's.
    const b = make();
    const men = [b.sides[0].men, b.sides[1].men];
    const set = [addElement(b, 0, 'tank_light', -2, 0), addElement(b, 1, 'infantry', 2, 0)];
    for (const e of set) expect(e.formation).toBe(-1);
    expect(b.sides[0].men).toBeGreaterThan(men[0]!);
    expect(b.sides[1].men).toBeGreaterThan(men[1]!);
    for (const e of set) e.out = true;
    concede(b, 1);
    stepBattle(b, 1);
    const r = resultOf(b)!;
    expect(r.formations.map((f) => f.id)).toEqual(before.formations.map((f) => f.id));
    expect(r.formations.map((f) => f.lost)).toEqual(before.formations.map((f) => f.lost));
    expect(r.formations.map((f) => f.men)).toEqual(before.formations.map((f) => f.men));
  });

  it('a battle has its place: its cell, the country about it, and the way the fight runs on the map (ADR-1290)', () => {
    const w = world.cells.w;
    for (const g of battles) {
      const cell = g.y * w + g.x;
      expect(g.ground).toBe(cell + 1);
      expect(g.around).toHaveLength(9);
      expect(g.around![4]).toBe(g.terrain);
      for (let k = 0; k < 9; k++) {
        const y = g.y + Math.floor(k / 3) - 1;
        const x = (g.x + (k % 3) - 1 + w) % w;
        if (y >= 0 && y < world.cells.h) expect(g.around![k]).toBe(TERRAIN_IDS[world.cells.terrain[y * w + x]!]);
      }
      // The way from side 0's men to side 1's: its longer part is the whole of it, unless they stand as one.
      const [fx, fy] = g.facing!;
      expect(Math.max(Math.abs(fx), Math.abs(fy)) === 1 || (fx === 0 && fy === 0)).toBe(true);
      const c = world.formations.cols;
      const middle = (side: 0 | 1): number => {
        const fs = g.sides[side].formations.filter((f) => f.arrives === undefined);
        const men = fs.reduce((n, f) => n + c.strength[f.id]!, 0);
        return fs.reduce((n, f) => n + c.strength[f.id]! * c.x[f.id]!, 0) / men;
      };
      // No battle of these is across the map's seam: side 1 is east of side 0 where the way says east.
      if (Math.abs(fx) === 1 && Math.abs(middle(1) - middle(0)) < w / 2) expect(Math.sign(middle(1) - middle(0))).toBe(fx);
      // The same place is the same ground at another hour, whatever the battle's dice.
      expect(planOf({ ...g, seed: g.seed + 1, tick: g.tick + 5 }).ground).toEqual(planOf(g).ground);
      expect(planOf(g).ground!.seed).toBe(cell + 1);
    }
  });

  it('the sea about a place is a shore on the field, on the side the map has it; woods and hills about it are more of them (ADR-1290)', () => {
    const land = (...sea: number[]): string[] => Array.from({ length: 9 }, (_, k) => (sea.includes(k) ? 'water' : 'plains'));
    // Cells: 0 1 2 / 3 4 5 / 6 7 8, from the north-west. Side 0 west of side 1: the map as it lies.
    expect(groundOf({ ground: 7, around: land(), facing: [1, 0] })).toEqual({ seed: 7 });
    expect(groundOf({ ground: 7, around: land(0, 1, 2), facing: [1, 0] })).toEqual({ seed: 7, shore: 'north' });
    expect(groundOf({ ground: 7, around: land(6, 7, 8), facing: [1, 0] })).toEqual({ seed: 7, shore: 'south' });
    expect(groundOf({ ground: 7, around: land(0, 3, 6), facing: [1, 0] })).toEqual({ seed: 7, shore: 'west' });
    expect(groundOf({ ground: 7, around: land(2, 5, 8), facing: [1, 0] })).toEqual({ seed: 7, shore: 'east' });
    // Side 0 comes from the east: the map's west is behind side 1, and its north is the field's south.
    expect(groundOf({ ground: 7, around: land(0, 3, 6), facing: [-1, 0] })).toEqual({ seed: 7, shore: 'east' });
    expect(groundOf({ ground: 7, around: land(0, 1, 2), facing: [-1, 0] })).toEqual({ seed: 7, shore: 'south' });
    // Side 0 comes from the north: the map's north is at its back, the map's east on its left hand (the field's north).
    expect(groundOf({ ground: 7, around: land(0, 1, 2), facing: [0, 1] })).toEqual({ seed: 7, shore: 'west' });
    expect(groundOf({ ground: 7, around: land(2, 5, 8), facing: [0, 1] })).toEqual({ seed: 7, shore: 'north' });
    // One cell of sea is no shore; a strait is sea; the most sea is the shore, a flank before a back where they tie.
    expect(groundOf({ ground: 7, around: land(1), facing: [1, 0] })).toEqual({ seed: 7 });
    expect(groundOf({ ground: 7, around: ['crossing', 'crossing', 'crossing', 'plains', 'plains', 'plains', 'plains', 'plains', 'plains'], facing: [1, 0] })).toEqual({ seed: 7, shore: 'north' });
    expect(groundOf({ ground: 7, around: land(0, 1, 2, 3), facing: [1, 0] })!.shore).toBe('north');
    expect(groundOf({ ground: 7, around: land(0, 1, 3, 6), facing: [1, 0] })!.shore).toBe('west');
    // Standing as one, or no way given: as the map lies.
    expect(groundOf({ ground: 7, around: land(0, 1, 2), facing: [0, 0] })).toEqual({ seed: 7, shore: 'north' });
    expect(groundOf({ ground: 7, around: land(0, 1, 2) })).toEqual({ seed: 7, shore: 'north' });
    // The country about it.
    const about = ['forest', 'forest', 'hills', 'mountains', 'plains', 'hills', 'plains', 'plains', 'plains'];
    expect(groundOf({ ground: 7, around: about, facing: [1, 0] })).toEqual({ seed: 7, woods: 2, hills: 2 });
    expect(groundOf({ ground: 7, around: Array.from({ length: 9 }, () => 'forest'), facing: [1, 0] })!.woods).toBe(MORE_WOODS);
    expect(groundOf({ ground: 7, around: Array.from({ length: 9 }, () => 'mountains'), facing: [1, 0] })!.hills).toBe(MORE_HILLS);
    // What is no place is none; a place with nothing told about it is its seed alone.
    expect(groundOf({})).toBeUndefined();
    expect(groundOf({ ground: 7, around: ['water'] })).toEqual({ seed: 7 });
    // A battle of before this has no place, and is planned as it was.
    const { ground: _g, around: _a, facing: _f, ...old } = battles[0]!;
    expect(planOf(old as GameBattle).ground).toBeUndefined();
    expect(battleOfAddress(addressOf(old as GameBattle))).toEqual(old);
  });

  it('a shore is the sea along that edge of any kind of field, a beach before it, and the rest of the field as it was (ADR-1290)', () => {
    for (const map of MAP_NAMES) {
      const plain = countryOf(map, 5).land;
      for (const edge of EDGES) {
        const shore = countryOf(map, 5, false, { shore: edge }).land;
        // Made the same twice, and not the country without a shore.
        expect(countryOf(map, 5, false, { shore: edge }).land).toBe(shore);
        expect(shore).not.toBe(plain);
        let sea = 0;
        let beach = 0;
        let sand = 0;
        let inlandSame = 0;
        let inlandAll = 0;
        for (let z = -19.5; z <= 19.5; z += 1) {
          for (let x = -29.5; x <= 29.5; x += 1) {
            const d = inland(x, z, edge);
            const kind = kindAt(shore, x, z);
            if (d < -1.5) {
              expect(kind === FieldTerrain.water || kind === FieldTerrain.crossing).toBe(true);
              sea++;
            } else if (d > 0.5 && d < 3.5) {
              // Nothing is built or grown on the beach: sand, but for a pool, a river's mouth, or a ridge that runs into the sea.
              expect([FieldTerrain.forest, FieldTerrain.urban, FieldTerrain.marsh] as number[]).not.toContain(kind);
              beach++;
              if (kind === FieldTerrain.plains) sand++;
            } else if (d > 6) {
              inlandAll++;
              if (kind === kindAt(plain, x, z)) inlandSame++;
            }
          }
        }
        expect(sea).toBeGreaterThan(20);
        expect(sand / beach).toBeGreaterThan(0.8);
        // Past the beach it is the kind's own country (but for what stood on the shore and is gone).
        expect(inlandSame / inlandAll).toBeGreaterThan(0.97);
        // Both sides form up on dry ground.
        for (const p of shore.deploy) expect(kindAt(shore, p.x, p.y) === FieldTerrain.water).toBe(false);
      }
    }
    // More woods about a place are more forest on an open field.
    const count = (l: ReturnType<typeof landOf>): number => {
      let n = 0;
      for (let z = -19.5; z <= 19.5; z += 1) for (let x = -29.5; x <= 29.5; x += 1) if (kindAt(l, x, z) === FieldTerrain.forest) n++;
      return n;
    };
    expect(count(countryOf('ridge', 5, false, { woods: MORE_WOODS }).land)).toBeGreaterThan(count(countryOf('ridge', 5).land));
  });

  it('a battle on a shore is fought to an end, nobody in the sea (ADR-1290)', () => {
    const g = battles[battles.length - 1]!;
    for (const edge of EDGES) {
      const plan = planOf(g);
      const field = fieldOf(plan.spec);
      const land = countryOf(field.map, plan.ground!.seed, false, { shore: edge }).land;
      const b = newBattle(land, plan.tags as [string, string], BATTLE_GROUP, plan.seed, { forces: plan.forces, air: plan.air, weather: 'clear', ...(field.battle === 'meeting' ? {} : { defender: field.battle === 'defend' ? 0 : 1 }) });
      b.sides[0].ai = true;
      for (const e of b.elements) expect(kindAt(land, e.x, e.y)).not.toBe(FieldTerrain.water);
      while (!b.over && b.hour < 1300) {
        thinkSide(b, 0);
        thinkSide(b, 1);
        stepBattle(b, 1);
        if (b.hour % 20 === 0) for (const e of b.elements) if (!e.out && !e.fled) expect(kindAt(land, e.x, e.y)).not.toBe(FieldTerrain.water);
      }
      expect(b.over).not.toBeNull();
    }
  }, 600_000);

  it('a side that fights from a beach is told, and has the sea and its barges at its back on the field; its org is the game\'s (ADR-1291)', { timeout: 900_000 }, () => {
    // No battle of the first world is one: Gibraltar's garrison holds its ground.
    for (const g of battles) if (g.holder !== null) expect(g.landing === g.holder).toBe(false);
    // Britain ashore in Spain, October 1938.
    const later = at1938(99, 6648);
    const w = later.world;
    const before = later.hash();
    const all = gameBattles(w).map((b) => gameBattleOf(w, b.formation, names)).filter((g): g is GameBattle => g !== null);
    const landings = all.filter((g) => g.landing !== undefined);
    expect(later.hash()).toBe(before);
    expect(landings.length).toBeGreaterThan(0);
    expect(landings.length).toBeLessThan(all.length);
    const c = w.formations.cols;
    for (const g of all) {
      const share = g.sides.map((side) => {
        const here = side.formations.filter((f) => f.arrives === undefined);
        const men = here.reduce((n, f) => n + c.strength[f.id]!, 0);
        return here.filter((f) => fromBeach(w, f.id)).reduce((n, f) => n + c.strength[f.id]!, 0) / men;
      });
      if (g.landing === undefined) continue;
      // It does not hold, most of its men are fed over a beach and the other's are not, and the sea is about the place.
      expect(g.holder).not.toBe(g.landing);
      expect(share[g.landing]!).toBeGreaterThan(0.5);
      expect(share[1 - g.landing]!).toBeLessThanOrEqual(0.5);
      expect(g.around!.some((t) => t === 'water' || t === 'crossing')).toBe(true);
      expect(battleOfAddress(addressOf(g))).toEqual(g);
    }
    const g = landings[0]!;
    for (const side of [0, 1] as const) {
      const from: GameBattle = { ...g, landing: side, holder: null };
      const plan = planOf(from);
      expect(plan.ground!.shore).toBe(side === 0 ? 'west' : 'east');
      expect(plan.ground!.barges).toBe(true);
      // It comes on; where the other holds, as the game has it.
      expect(plan.spec.stance).toBe(side === 0 ? 'attack' : 'defend');
      expect(planOf({ ...from, holder: side === 0 ? 1 : 0 }).spec.stance).toBe(side === 0 ? 'attack' : 'defend');
      // The org handed is the game's: its landing cut it there already, and the diorama cuts no more.
      expect(plan.forces[side].map((f) => f.org)).toEqual(g.sides[side].formations.map((f) => f.org));
      const field = fieldOf(plan.spec);
      expect(field.map).not.toBe('coast');
      const country = countryOf(field.map, plan.ground!.seed, false, plan.ground);
      const barges = country.props.filter((p) => p.model === 'barge');
      expect(barges.length).toBe(5);
      for (const p of barges) expect(Math.abs(inland(p.x, p.z, plan.ground!.shore!))).toBeLessThan(2.5);
      expect(countryOf(field.map, plan.ground!.seed, false, { shore: plan.ground!.shore! }).props.some((p) => p.model === 'barge')).toBe(false);
      const land = country.land;
      const b = newBattle(land, plan.tags as [string, string], BATTLE_GROUP, plan.seed, { forces: plan.forces, air: plan.air, weather: 'clear', defender: field.battle === 'defend' ? 0 : 1 });
      expect(b.landing).toBeNull();
      b.sides[0].ai = true;
      for (const e of b.elements) expect(kindAt(land, e.x, e.y)).not.toBe(FieldTerrain.water);
      while (!b.over && b.hour < 1300) {
        thinkSide(b, 0);
        thinkSide(b, 1);
        stepBattle(b, 1);
        if (b.hour % 20 === 0) for (const e of b.elements) if (!e.out && !e.fled) expect(kindAt(land, e.x, e.y)).not.toBe(FieldTerrain.water);
      }
      expect(b.over).not.toBeNull();
    }
    // A battle of before this has no such mark, and is planned as it was.
    const { landing: _l, ...old } = g;
    expect(planOf(old as GameBattle).ground!.barges).toBeUndefined();
  });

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
