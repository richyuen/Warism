/**
 * The diorama's sea under sail (ROADMAP R560): the ships of 1805 and 1848 fought by hand. Their figures are the game's; a ship
 * fires to her sides alone and turns one to her enemy by herself; shot along her length does more; she goes by the wind; and
 * a battle of those worlds is handed over and comes back as 1938's is.
 */
import { describe, expect, it } from 'vitest';
import sailJson from '../../data/units/sea1848.json' with { type: 'json' };
import squadronsJson from '../../data/templates/sea1848.json' with { type: 'json' };
import manifestJson from '../../src/app/diorama/models/manifest.json' with { type: 'json' };
import { SAIL_MODELS } from '../../src/app/diorama/assets';
import { thinkSea } from '../../src/app/diorama/seaAi';
import { bears, between, type FleetSpec, newSeaBattle, orderAttack, orderMove, rakes, type SeaBattle, type SeaEvent, type SeaPlan, seaResultOf, stepSea } from '../../src/app/diorama/seaBattle';
import { SAIL_SQUADRON_IDS, sampleSea, seaAddressOf, seaBattleOfAddress, seaPlanOf } from '../../src/app/diorama/seaHandover';
import {
  BEFORE_WIND, FIRE_HOUR, gunOn, INTO_WIND, LIMIT_MINUTES, OPEN_MAX, OPEN_MIN, RAKE, SAIL_APART, SAIL_IDS, SAIL_LINE, SAIL_STAND_OFF, SAIL_UNITS, SEA_D, SEA_W, shipRule, WIND_TOWARD, windPace,
} from '../../src/app/diorama/seaRules';
import { SEA_TEXT } from '../../src/app/diorama/seaStrings';
import { WAVES } from '../../src/app/diorama/seaWaves';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { seaResultCommand, type GameSeaBattle } from '../../src/shared/gameSeaBattle';
import { contentOf } from '../../src/sim/content';
import { cellOf } from '../../src/sim/data/terrain';
import { Sim } from '../../src/sim/sim';
import { elementIndex, equipFormation } from '../../src/sim/systems/elements';
import type { BattleNames } from '../../src/sim/systems/gameBattle';
import { gameSeaBattleOf } from '../../src/sim/systems/gameSeaBattle';
import { declareWar } from '../../src/sim/systems/war';
import { applyCommand } from '../../src/sim/tick';
import { navOf, type World } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';
import { beforeTaken, seaHandedBreaks, seaTakenBreaks } from '../helpers/randomHands';
import { id1805, tag1805 } from '../helpers/risingInvariants';

const fleet = (id: number, ships: readonly string[], more: Partial<FleetSpec> = {}): FleetSpec => ({
  id, template: 'line_squadron', nation: id < 10 ? 'ENG' : 'FRA', came: ships.length, km: 5, attack: 1, defense: 1, ships: ships.map((unit, k) => ({ e: id * 100 + k, unit, wound: 0 })), wings: [], ...more,
});
const plan = (west: readonly FleetSpec[], east: readonly FleetSpec[], range = 20): SeaPlan => ({ tags: ['ENG', 'FRA'], fleets: [west, east], range });
type Salvo = Extract<SeaEvent, { kind: 'salvo' }>;
/** Runs the battle, both sides by their AI if asked, and gives every salvo fired with the minute it was. */
const run = (b: SeaBattle, minutes: number, think = false): (Salvo & { at: number })[] => {
  const out: (Salvo & { at: number })[] = [];
  for (let k = 0; k < minutes && !b.over; k++) {
    if (think) {
      thinkSea(b, 0);
      thinkSea(b, 1);
    }
    stepSea(b, 1);
    for (const ev of b.events) if (ev.kind === 'salvo') out.push({ ...ev, at: b.minute });
  }
  return out;
};
/** Two ships of the line `apart` units from each other, west to east, their bows at `mine` and `theirs`; the second fires nothing. */
const duel = (apart: number, mine: number, theirs: number, seed = 3): SeaBattle => {
  const b = newSeaBattle(plan([fleet(1, ['ship_of_the_line'])], [fleet(11, ['ship_of_the_line'], { attack: 0 })]), seed);
  Object.assign(b.ships[0]!, { x: -apart / 2, y: 0, heading: mine });
  Object.assign(b.ships[1]!, { x: apart / 2, y: 0, heading: theirs });
  return b;
};
const NORTH = -Math.PI / 2;

/** Two squadrons of the line of 1805, Britain's and France's, within each other's guns in the Atlantic; nobody else at war there, no AI. */
function met(): { sim: Sim; w: World; mine: number; theirs: number; names: BattleNames } {
  const size = 'S';
  const sim = new Sim({ scenario: '1805', seed: 7, assets: loadAssets('1805', size), options: { size } });
  const w = sim.world;
  w.settings.aiEnabled = false;
  const { rules } = contentOf('1805');
  const [ENG, FRA] = [id1805('ENG'), id1805('FRA')];
  if (!w.wars.atWar(ENG, FRA)) expect(declareWar(w, ENG, FRA, true)).not.toBeNull();
  const template = rules.templates.findIndex((t) => t.id === 'line_squadron');
  // In the Atlantic west of Portugal, two and a half kilometres from each other.
  const { w: W, h: H } = w.cells;
  const [cx, cy] = cellOf(-11, 41, W, H).map(Math.floor) as [number, number];
  const set = (nation: number, x: number): number => {
    const f = w.formations;
    const at = f.create();
    f.cols.nation[at] = nation;
    f.cols.x[at] = x;
    f.cols.y[at] = cy + 0.5;
    f.cols.template[at] = template;
    f.cols.supply[at] = 1;
    f.cols.org[at] = 1;
    equipFormation(w, at, template);
    expect(w.afloat(at)).toBe(true);
    return at;
  };
  const mine = set(ENG, cx + 0.5);
  const theirs = set(FRA, cx + 0.5 + 2.5 / navOf(w).grid.kx[cy]!);
  return { sim, w, mine, theirs, names: { tagOf: tag1805, templates: rules.templates.map((t) => t.id), units: rules.units.map((u) => u.id), world: '1805' } };
}

describe('the diorama\'s sea under sail (R560)', () => {
  it('its ships are the game\'s: every one of 1805\'s and 1848\'s with its figures, four units of the field to a kilometre, and a look of its own', () => {
    expect([...SAIL_IDS].sort()).toEqual(sailJson.types.map((u) => u.id).sort());
    expect([...SAIL_SQUADRON_IDS].sort()).toEqual(squadronsJson.templates.map((s) => s.id).sort());
    const manifest = manifestJson as { models: Record<string, { kind: string; length?: number }> };
    const looks = new Set<string>();
    for (const row of sailJson.types) {
      const r = shipRule(row.id);
      expect([r.hard, r.hp, r.armor, r.piercing]).toEqual([row.stats.hard, row.stats.hpPerUnit, row.stats.armor, row.stats.piercing]);
      expect(r.rangeKm).toBe(row.stats.range_km * SAIL_UNITS);
      expect(r.kmh).toBe(row.stats.speed_kmh * SAIL_UNITS);
      expect(r.torpedo + r.asw).toBe(0);
      expect(r.sail).toEqual({ steam: row.id === 'steam_frigate' || row.id === 'ironclad' });
      expect(manifest.models[r.model]?.kind, r.model).toBe('ship');
      expect(manifest.models[r.model]?.length, r.model).toBe(r.length);
      // A ship whose file the page does not know is drawn as one of 1938's.
      expect(SAIL_MODELS).toContain(r.model);
      expect(SEA_TEXT.sailClass(r.cls, [row.id])).toBeTruthy();
      looks.add(r.model);
    }
    expect(looks.size).toBe(sailJson.types.length);
    expect(shipRule('battleship').sail).toBeUndefined();
    // An ironclad is of the line of battle, and no ship of the line.
    const bb = shipRule('ironclad').cls;
    expect(shipRule('ship_of_the_line').cls).toBe(bb);
    expect([['ship_of_the_line'], ['ironclad', 'ironclad'], ['ironclad', 'ship_of_the_line']].map((u) => SEA_TEXT.sailClass(bb, u))).toEqual(['Ships of the line', 'Ironclads', 'Ironclads and the line']);
    // The page's waves run before the wind the ships sail by.
    // The page's longest waves run before the wind, near enough to be seen so.
    expect(Math.abs(WAVES[0]!.toward - WIND_TOWARD)).toBeLessThan(0.25);
  });

  it('a ship fires to her sides alone: at nothing ahead of her or astern, and at what is off her beam', () => {
    for (const [heading, fires] of [[0, false], [Math.PI, false], [NORTH, true], [-NORTH, true], [NORTH + 0.8, true], [NORTH + 1, false]] as const) {
      const b = duel(8, heading, 0);
      expect(bears(b.ships[0]!, b.ships[1]!)).toBe(fires);
      // Held as she lies: she has a place to go, and she is on it.
      b.ships[0]!.rule = { ...b.ships[0]!.rule, turn: 0, kmh: 0 };
      b.ships[1]!.rule = { ...b.ships[1]!.rule, turn: 0, kmh: 0 };
      const shots = run(b, 40);
      expect(shots.length > 0).toBe(fires);
      // North, her enemy in the east is to starboard; south, to port.
      if (heading === NORTH) expect(new Set(shots.map((s) => s.side))).toEqual(new Set([1]));
      if (heading === -NORTH) expect(new Set(shots.map((s) => s.side))).toEqual(new Set([-1]));
    }
  });

  it('she turns a side to her enemy by herself: ordered at him she closes, lies along him at her stand-off and fires; at rest she turns where she is', () => {
    const b = duel(20, 0, NORTH);
    b.ships[1]!.rule = { ...b.ships[1]!.rule, turn: 0, kmh: 0 };
    orderAttack(b, [1], 2);
    // (Her own shots: his side is to her from the first.)
    const shots = run(b, 120).filter((x) => x.from === 1);
    // Twenty units off he is out of her reach; within some half an hour she is at him, and from there her guns are never long without him.
    expect(shots[0]!.at).toBeGreaterThan(5);
    expect(shots[0]!.at).toBeLessThan(40);
    expect(shots.length).toBeGreaterThan(12);
    const d = between(b.ships[0]!, b.ships[1]!);
    expect(d).toBeGreaterThan(0.5 * SAIL_STAND_OFF * 12);
    expect(d).toBeLessThan(12);
    // One stopped with her bow at an enemy in her reach brings her side round and stays where she is.
    const still = duel(9, 0, NORTH);
    still.ships[1]!.rule = { ...still.ships[1]!.rule, turn: 0, kmh: 0 };
    const fired = run(still, 40).filter((x) => x.from === 1);
    expect(fired.length).toBeGreaterThan(5);
    expect(still.ships[0]!.x).toBeCloseTo(-4.5, 6);
    expect(still.ships[0]!.y).toBeCloseTo(0, 6);
  });

  it('a broadside does the game\'s damage, an hour\'s in FIRE_HOUR minutes, and half as much again along her length', () => {
    const of = (theirs: number): { lost: number; hits: number } => {
      const b = duel(8, NORTH, theirs, 5);
      b.fleets[0]!.attack = 0.1;
      for (const s of b.ships) s.rule = { ...s.rule, turn: 0, kmh: 0 };
      expect(rakes(b.ships[0]!, b.ships[1]!)).toBe(Math.abs(Math.cos(theirs)) > 0.9);
      const shots = run(b, 600);
      expect(new Set(shots.map((s) => s.raked))).toEqual(new Set([Math.abs(Math.cos(theirs)) > 0.9]));
      return { lost: b.ships[1]!.rule.hp - b.ships[1]!.hp, hits: shots.filter((s) => s.from === 1 && s.hit).length };
    };
    const abeam = of(NORTH);
    const line = shipRule('ship_of_the_line');
    const expected = (gunOn(line, line) * 0.1 * 600) / FIRE_HOUR;
    expect(abeam.lost).toBeGreaterThan(expected * 0.75);
    expect(abeam.lost).toBeLessThan(expected * 1.25);
    // His bow to her, or his stern: each hit does so much more.
    for (const end of [0, Math.PI]) {
      const raked = of(end);
      expect(raked.hits).toBeGreaterThan(20);
      expect(raked.lost / raked.hits).toBeCloseTo((abeam.lost / abeam.hits) * RAKE, 6);
    }
  });

  it('a ship under sail goes by the wind: her whole speed across it, less before it, a third into it; one with steam the same on every course', () => {
    const line = shipRule('ship_of_the_line');
    expect(windPace(line, WIND_TOWARD + Math.PI / 2)).toBeCloseTo(1);
    expect(windPace(line, WIND_TOWARD)).toBeCloseTo(BEFORE_WIND);
    expect(windPace(line, WIND_TOWARD + Math.PI)).toBeCloseTo(INTO_WIND);
    // Neither side has the better of it: a course from the west and the same from the east are as fast.
    for (let h = -1.5; h <= 1.5; h += 0.25) expect(windPace(line, Math.PI - h), String(h)).toBeCloseTo(windPace(line, h));
    // Neither side opens with the gauge: bows at each other both make their whole speed, all but.
    expect(Math.abs(windPace(line, 0) - windPace(line, Math.PI))).toBeLessThan(0.02);
    for (const h of [0, 1, 2, 3, 4, 5, 6]) expect(windPace(shipRule('steam_frigate'), h)).toBe(1);
    const run30 = (unit: string, y: number): number => {
      const b = newSeaBattle(plan([fleet(1, [unit])], [fleet(11, ['troopship'])]), 1);
      Object.assign(b.ships[0]!, { x: -30, y: 0, heading: Math.sign(y) * Math.PI / 2 });
      orderMove(b, [1], -30, y);
      run(b, 15);
      return Math.abs(b.ships[0]!.y);
    };
    expect(run30('frigate', -20) / run30('frigate', 20)).toBeLessThan(0.55);
    expect(run30('steam_frigate', -20) / run30('steam_frigate', 20)).toBeCloseTo(1);
  });

  it('the two sides open in lines on the field, squadron beside squadron, no ship on another, within the field\'s range', () => {
    for (const [world, range] of [['1805', 2], ['1848', 6], ['1805', 60]] as const) {
      const g = { ...sampleSea(11, ['ENG', 'FRA'], ['', ''], world), range };
      expect(g.world).toBe(world);
      const b = newSeaBattle(seaPlanOf(g).plan, 5);
      expect(b.sail).toBe(true);
      const open = Math.min(OPEN_MAX, Math.max(OPEN_MIN, range * SAIL_UNITS));
      for (const side of [0, 1] as const) {
        const ships = b.ships.filter((s) => s.side === side);
        expect(Math.min(...ships.map((s) => Math.abs(s.x)))).toBeCloseTo(open / 2);
        const lines = new Map<number, number>();
        for (const s of ships) lines.set(s.x, (lines.get(s.x) ?? 0) + 1);
        expect(Math.max(...lines.values())).toBeLessThanOrEqual(SAIL_LINE);
        // Two squadrons of seven and five or four and the like: no more lines than they need.
        expect(lines.size).toBeLessThanOrEqual(2);
      }
      for (const s of b.ships) {
        expect(Math.sign(s.x)).toBe(s.side === 0 ? -1 : 1);
        expect(Math.abs(s.x)).toBeLessThan(SEA_W / 2);
        expect(Math.abs(s.y)).toBeLessThan(SEA_D / 2);
        for (const o of b.ships) if (o.id > s.id) expect(between(s, o)).toBeGreaterThanOrEqual(SAIL_APART);
      }
    }
    // Troopships in a line of their own, behind.
    const b = newSeaBattle(plan([fleet(1, Array.from({ length: 12 }, () => 'troopship')), fleet(2, ['frigate', 'corvette'])], [fleet(11, ['frigate'])]), 5);
    const back = Math.min(...b.ships.filter((s) => s.rule.cls === 'tp').map((s) => Math.abs(s.x)));
    expect(back).toBeGreaterThan(Math.max(...b.ships.filter((s) => s.side === 0 && s.rule.cls !== 'tp').map((s) => Math.abs(s.x))));
  });

  it('a convoy without guns is not off the field at the first hit: it breaks off by the game\'s rule, once half of it is lost', () => {
    const b = newSeaBattle(plan([fleet(1, ['frigate', 'frigate', 'frigate', 'corvette', 'corvette'])], [fleet(11, Array.from({ length: 12 }, () => 'troopship'), { template: 'troopship_group' })]), 6);
    let broke = -1;
    let hit = -1;
    for (let k = 0; k < LIMIT_MINUTES && !b.over; k++) {
      thinkSea(b, 0);
      thinkSea(b, 1);
      stepSea(b, 1);
      const sunk = b.ships.filter((s) => s.side === 1 && s.out === 'sunk').length;
      if (hit < 0 && b.ships.some((s) => s.side === 1 && s.hit)) hit = b.minute;
      if (broke < 0 && b.fleets[1]!.leaving) {
        broke = b.minute;
        expect(2 * (12 - sunk)).toBeLessThan(12);
      }
    }
    expect(hit).toBeGreaterThan(0);
    expect(broke).toBeGreaterThan(hit);
    expect(b.over!.winner).toBe(0);
  });

  it('neither side has the better of it from the start: two equal fleets lie as in a mirror until the first ship goes down', () => {
    for (const world of ['1805', '1848'] as const)
      for (let seed = 1; seed <= 6; seed++) {
        const g = sampleSea(seed * 104_729, ['ENG', 'FRA'], ['', ''], world);
        g.sides[1].fleets = g.sides[0].fleets.map((f) => ({ ...f, id: f.id + 50, nation: 'FRA', ships: f.ships.map((s) => ({ ...s, e: s.e + 500 })) }));
        const b = newSeaBattle(seaPlanOf(g).plan, seed);
        const half = b.ships.length / 2;
        const what = `${world}, seed ${seed}`;
        while (b.ships.every((s) => s.out === null) && b.minute < 20) {
          run(b, 1, true);
          // In the minute one goes down the next of the other side aims at another.
          if (b.ships.some((s) => s.out !== null)) break;
          for (let k = 0; k < half; k++) {
            const [w, e] = [b.ships[k]!, b.ships[k + half]!];
            expect(Math.abs(w.x + e.x), `${what}, minute ${b.minute}, ship ${k}: as far from the middle`).toBeLessThan(1e-6);
            expect(Math.abs(w.y - e.y), `${what}, minute ${b.minute}, ship ${k}: as far along the line`).toBeLessThan(1e-6);
          }
        }
        expect(b.minute, what).toBeGreaterThan(12);
      }
  });

  it('two AIs fight a battle of both times to its end, the same from the same seed, and between equal fleets the one side wins as often as the other', () => {
    const won = [0, 0];
    let minutes = 0;
    // Other squadrons each time, and many: the west wins 251 of these, and 183 where it moves before the east.
    const battles = 480;
    for (let seed = 1; seed <= battles; seed++) {
      const g = sampleSea(seed * 104_729, ['ENG', 'FRA'], ['', ''], seed % 2 === 0 ? '1805' : '1848');
      // Both sides the same ships.
      g.sides[1].fleets = g.sides[0].fleets.map((f) => ({ ...f, id: f.id + 50, nation: 'FRA', ships: f.ships.map((s) => ({ ...s, e: s.e + 500 })) }));
      const fought = (): SeaBattle => {
        const b = newSeaBattle(seaPlanOf(g).plan, seed);
        run(b, LIMIT_MINUTES, true);
        return b;
      };
      const b = fought();
      expect(b.over).not.toBeNull();
      expect(b.minute).toBeLessThan(LIMIT_MINUTES);
      minutes += b.minute;
      won[b.over!.winner]!++;
      if (seed <= 2) expect(JSON.stringify(fought().ships.map((s) => [s.x, s.y, s.hp, s.out]))).toBe(JSON.stringify(b.ships.map((s) => [s.x, s.y, s.hp, s.out])));
      const r = seaResultOf(b)!;
      expect(r.fleets.map((f) => f.id).sort((p, q) => p - q)).toEqual(g.sides.flatMap((s) => s.fleets.map((f) => f.id)).sort((p, q) => p - q));
    }
    expect(Math.min(...won), `${won[0]} won by the west, ${won[1]} by the east`).toBeGreaterThan(205);
    // A battle of some hours: not over in one, nor a night long.
    expect(minutes / battles).toBeGreaterThan(90);
    expect(minutes / battles).toBeLessThan(600);
  });

  it('a sea battle of 1805\'s world is handed over by its name, fought under sail, and its result comes back', () => {
    const { sim, w, mine, names } = met();
    sim.step(1);
    const g = gameSeaBattleOf(w, mine, names)!;
    expect(g.world).toBe('1805');
    expect(g.sides.map((s) => s.tag)).toEqual(['ENG', 'FRA']);
    expect(seaBattleOfAddress(seaAddressOf(g))).toEqual(g);
    const handed = seaPlanOf(g);
    expect(handed.world).toBe('1805');
    expect(handed.skipped).toEqual([]);
    expect(handed.plan.range).toBe(g.range * SAIL_UNITS);
    const b = newSeaBattle(handed.plan, g.seed);
    run(b, LIMIT_MINUTES, true);
    const r = seaResultOf(b)!;
    const left = r.fleets.find((f) => f.id === mine)!.ships.reduce((n, s) => n + s.ships, 0);
    expect(applyCommand(w, seaResultCommand(g, mine, r))).toBe(Refusal.None);
    expect((elementIndex(w).get(mine) ?? []).reduce((n, e) => n + w.elements.cols.strength[e]!, 0)).toBe(left);
    // A battle of 1938's names no world, and is not under sail.
    expect(seaPlanOf(sampleSea(3, ['ENG', 'GER'])).world).toBeUndefined();
    expect(newSeaBattle(seaPlanOf(sampleSea(3, ['ENG', 'GER'])).plan, 1).sail).toBe(false);
  });
});

describe('the checker of battles at sea by hand, red with each rule out', () => {
  const said = (change: (g: GameSeaBattle, w: World) => void = () => {}): string => {
    const { sim, w, mine, names } = met();
    sim.step(1);
    const g = gameSeaBattleOf(w, mine, names)!;
    change(g, w);
    return seaHandedBreaks(w, g, names).join('; ');
  };
  /** The second side beaten: a third of its ships sunk, it breaks off. `change`: what the world is made to say after it. */
  const took = (change: (w: World, mine: number, theirs: number) => void = () => {}): string[] => {
    const { sim, w, mine, theirs, names } = met();
    sim.step(1);
    const g = gameSeaBattleOf(w, mine, names)!;
    const given = g.sides.flatMap((side, k) => side.fleets.map((f) => ({ id: f.id, breaks: k === 1, ships: f.ships.map((x, i) => ({ e: x.e, ships: k === 1 && i % 3 === 0 ? 0 : x.ships, wound: 0.5 })) })));
    const wounds = new Map(g.sides.flatMap((side) => side.fleets.flatMap((f) => f.ships.map((x) => [x.e, x.wound] as const))));
    const was = beforeTaken(w);
    expect(applyCommand(w, seaResultCommand(g, mine, { winner: 0, fleets: given }))).toBe(Refusal.None);
    change(w, mine, theirs);
    return [...new Set(seaTakenBreaks(w, g, mine, given, was, wounds, names).map((l) => l.split(':')[0]!))];
  };

  it('has nothing to say of a sea battle as the game hands it over and takes it back', () => {
    expect(said()).toBe('');
    expect(took()).toEqual([]);
  });

  it('nobody on a side; states at peace; a fleet twice; a ship it has not, or with other wounds; a kind the page has none of', () => {
    expect(said((g) => void (g.sides[1].fleets = []))).toMatch(/nobody on a side/);
    expect(said((_, w) => void [...w.wars.list].forEach((x) => w.wars.end(x)))).toMatch(/at peace/);
    expect(said((g) => void g.sides[0].fleets.push(g.sides[0].fleets[0]!))).toMatch(/twice/);
    expect(said((g) => void g.sides[0].fleets[0]!.ships.pop())).toMatch(/other ships than it has/);
    expect(said((g) => void (g.sides[0].fleets[0]!.ships[0]!.wound += 0.1))).toMatch(/other ships than it has/);
    expect(said((g) => void (g.sides[0].fleets[0]!.ships[0]!.unit = 'galley'))).toMatch(/no ship for: galley/);
  });

  it('a ship not sunk, or mended; a beaten fleet that stays, or one that stood and goes; no row in the news; a battle that is not over', () => {
    const first = (w: World, f: number): number => (elementIndex(w).get(f) ?? []).find((e) => w.elements.cols.strength[e]! > 0)!;
    expect(took((w, mine) => void (w.elements.cols.strength[first(w, mine)] = 0))).toEqual(['taken']);
    expect(took((w, mine) => void (w.elements.cols.wound[first(w, mine)] = -0.5))).toEqual(['taken']);
    expect(took((w, _, theirs) => void (w.formations.cols.retreat[theirs] = 0))).toEqual(['broke']);
    expect(took((w, mine) => void (w.formations.cols.retreat[mine] = 9))).toEqual(['broke']);
    expect(took((w) => void (w.out.events.length = 0))).toEqual(['told']);
    expect(took((w) => { const i = w.out.events.findIndex((k, j) => j % 6 === 1 && k === EventKind.SeaBattle); w.out.events.push(...w.out.events.slice(i - 1, i + 5)); })).toEqual(['told']);
    expect(took((w, mine) => void (w.formations.cols.engaged[mine] = 1))).toEqual(['again']);
  });
});
