/**
 * The battle diorama's sea (ADR-1293): the game's sea battle (SPEC §6.2) fought ship by ship. The rules are the
 * game's own figures; the battle is the same from the same seed; each weapon does what the game's does.
 */
import { describe, expect, it } from 'vitest';
import seaJson from '../../data/units/sea.json' with { type: 'json' };
import manifestJson from '../../src/app/diorama/models/manifest.json' with { type: 'json' };
import { thinkSea } from '../../src/app/diorama/seaAi';
import { addShip, afloat, between, concede, godFleetId, type FleetSpec, newSeaBattle, orderAttack, orderMove, type SeaBattle, type SeaPlan, seaResultOf, shareLeft, stepSea } from '../../src/app/diorama/seaBattle';
import { sampleSea, seaAddressOf, seaBattleOfAddress, seaPlanOf, SQUADRON_IDS, wantsSea } from '../../src/app/diorama/seaHandover';
import {
  APART, ARMOR_PEN, CARRIER_CYCLE, FIRE_HOUR, gunOn, LIMIT_MINUTES, NAVAL_STRIKE_FIRE, OPEN_MAX, OPEN_MIN, SCREEN, screenOf, SEA_D, SEA_FIRE_SCALE, SEA_W, HERO_SHIP_IDS, SHIP_IDS, SHIP_MODEL, shipRule,
  STRIKE_FIRST, STRIKE_FLIGHT, strikeOn, TORPEDO_RELOAD,
} from '../../src/app/diorama/seaRules';
import { SEA_TEXT } from '../../src/app/diorama/seaStrings';
import { TEXT } from '../../src/app/diorama/strings';
import { seaResultCommand, seaSummaryOf, seaTurned } from '../../src/shared/gameSeaBattle';
import { finiteCommand, inRange } from '../../src/shared/commands';
import { NAVAL_STRIKE_FIRE as SIM_STRIKE } from '../../src/sim/systems/airCombat';
import { ARMOR_PEN as SIM_PEN } from '../../src/sim/systems/combat';
import { CARRIER_CYCLE as SIM_CYCLE, SCREEN as SIM_SCREEN, SEA_FIRE_SCALE as SIM_SCALE } from '../../src/sim/systems/navalCombat';

const fleet = (id: number, ships: readonly string[], more: Partial<FleetSpec> = {}): FleetSpec => ({
  id, template: 'battle_squadron', nation: id < 10 ? 'ENG' : 'GER', came: ships.length, km: 20, attack: 1, defense: 1, ships: ships.map((unit, k) => ({ e: id * 100 + k, unit, wound: 0 })), wings: [], ...more,
});
const plan = (west: readonly FleetSpec[], east: readonly FleetSpec[], range = 20): SeaPlan => ({ tags: ['ENG', 'GER'], fleets: [west, east], range });
const run = (b: SeaBattle, minutes: number, think = false): void => {
  for (let k = 0; k < minutes && !b.over; k++) {
    if (think) {
      thinkSea(b, 0);
      thinkSea(b, 1);
    }
    stepSea(b, 1);
  }
};

describe('the diorama\'s sea (ADR-1293)', () => {
  it('its rules are the game\'s: the sim\'s constants by name, and every ship of the data with its figures and a model', () => {
    expect(ARMOR_PEN).toBe(SIM_PEN);
    expect(SEA_FIRE_SCALE).toBe(SIM_SCALE);
    expect(SCREEN).toBe(SIM_SCREEN);
    expect(CARRIER_CYCLE).toBe(SIM_CYCLE);
    expect(NAVAL_STRIKE_FIRE).toBe(SIM_STRIKE);
    const manifest = manifestJson as { models: Record<string, { kind: string; length?: number }> };
    expect(SHIP_IDS.length).toBe(seaJson.types.length + HERO_SHIP_IDS.length);
    for (const row of seaJson.types) {
      const r = shipRule(row.id);
      expect(r.hard).toBe(row.stats.hard);
      expect(r.hp).toBe(row.stats.hpPerUnit);
      expect(r.rangeKm).toBe(row.stats.range_km);
      expect(r.kmh).toBe(row.stats.speed_kmh);
      expect(r.torpedo).toBe((row.stats as { torpedo?: number }).torpedo ?? 0);
      expect(r.asw).toBe((row.stats as { asw?: number }).asw ?? 0);
      const model = manifest.models[SHIP_MODEL[r.cls]];
      expect(model?.kind).toBe('ship');
      // Drawn as long as the rules have it.
      expect(model?.length).toBe(r.length);
    }
    // A gun on armour its piercing does not beat does half; an aircraft's bomb too.
    expect(gunOn(shipRule('cruiser_heavy'), shipRule('battleship'))).toBe(24 * ARMOR_PEN * SEA_FIRE_SCALE);
    expect(gunOn(shipRule('battleship'), shipRule('battleship'))).toBe(55 * SEA_FIRE_SCALE);
    expect(strikeOn('naval_bomber', shipRule('battleship'))).toBe(20 * ARMOR_PEN);
    expect(strikeOn('naval_bomber', shipRule('destroyer'))).toBe(20);
    // A destroyer a ship takes the most off the torpedoes; more destroyers no more; none nothing.
    expect(screenOf(0, 4)).toBe(1);
    expect(screenOf(2, 4)).toBeCloseTo(1 - SCREEN / 2);
    expect(screenOf(4, 4)).toBeCloseTo(1 - SCREEN);
    expect(screenOf(9, 4)).toBeCloseTo(1 - SCREEN);
    expect(screenOf(3, 0)).toBe(1);
  });

  it('the two sides open on the field: the player\'s in the west, no ship on another, as far apart as the game has them within the field', () => {
    for (const range of [3, 20, 30, 250]) {
      const g = sampleSea(11, ['ENG', 'GER']);
      const b = newSeaBattle({ ...seaPlanOf(g).plan, range }, 5);
      const open = Math.min(OPEN_MAX, Math.max(OPEN_MIN, range));
      const front = [0, 1].map((side) => Math.min(...b.ships.filter((s) => s.side === side).map((s) => Math.abs(s.x))));
      expect(front[0]).toBeCloseTo(open / 2);
      expect(front[1]).toBeCloseTo(open / 2);
      for (const s of b.ships) {
        expect(Math.sign(s.x)).toBe(s.side === 0 ? -1 : 1);
        expect(Math.abs(s.x)).toBeLessThan(SEA_W / 2);
        expect(Math.abs(s.y)).toBeLessThan(SEA_D / 2);
        for (const o of b.ships) if (o.id > s.id) expect(between(s, o)).toBeGreaterThanOrEqual(APART);
      }
      expect(b.ships.length).toBe(g.sides.reduce((n, side) => n + side.fleets.reduce((m, f) => m + f.ships.length, 0), 0));
    }
  });

  it('the same battle from the same seed is the same, and another seed\'s is another', () => {
    const fought = (seed: number): string => {
      const b = newSeaBattle(seaPlanOf(sampleSea(3, ['ENG', 'GER'])).plan, seed);
      run(b, 240, true);
      return JSON.stringify(b.ships.map((s) => [s.x, s.y, s.hp, s.out]));
    };
    expect(fought(9)).toBe(fought(9));
    expect(fought(9)).not.toBe(fought(10));
  });

  it('a gun does the game\'s damage: its hard attack, half on armour it does not pierce, an hour\'s in FIRE_HOUR minutes', () => {
    // Two battleships that stand: one fires at a tenth of its strength, the other not at all.
    const b = newSeaBattle(plan([fleet(1, ['battleship'], { attack: 0.1 })], [fleet(11, ['battleship'], { attack: 0 })]), 4);
    const [mine, theirs] = b.ships;
    expect(between(mine!, theirs!)).toBeLessThan(shipRule('battleship').rangeKm);
    run(b, 600);
    expect(mine!.hp).toBe(2000);
    const expected = (gunOn(mine!.rule, theirs!.rule) * 0.1 * 600) / FIRE_HOUR;
    expect(2000 - theirs!.hp).toBeGreaterThan(expected * 0.75);
    expect(2000 - theirs!.hp).toBeLessThan(expected * 1.25);
    // Out of its reach it does nothing: a destroyer's guns at twenty kilometres.
    const far = newSeaBattle(plan([fleet(1, ['destroyer'])], [fleet(11, ['transport'])], 20), 4);
    far.ships[0]!.rule = { ...far.ships[0]!.rule, torpedo: 0 };
    run(far, 60);
    expect(far.ships[1]!.hp).toBe(far.ships[1]!.rule.hp);
    // What the other's orders make of the fire on it takes as much off.
    const hard = newSeaBattle(plan([fleet(1, ['battleship'], { attack: 0.1 })], [fleet(11, ['battleship'], { attack: 0, defense: 2 })]), 4);
    run(hard, 600);
    expect(2000 - hard.ships[1]!.hp).toBeCloseTo((2000 - theirs!.hp) / 2, 6);
  });

  it('only depth charges reach a submarine', () => {
    const near = (west: string, seed: number): SeaBattle => {
      const b = newSeaBattle(plan([fleet(1, [west])], [fleet(11, ['submarine'], { attack: 0 })]), seed);
      b.ships[0]!.x = -1.5;
      b.ships[1]!.x = 1.5;
      return b;
    };
    const guns = near('battleship', 2);
    run(guns, 120);
    expect(guns.ships[1]!.hp).toBe(100);
    const charges = near('destroyer', 2);
    run(charges, 120);
    expect(charges.ships[1]!.out).toBe('sunk');
    // And a submarine's torpedoes reach a ship on the surface.
    const b = newSeaBattle(plan([fleet(1, ['submarine'])], [fleet(11, ['transport', 'transport'], { attack: 0, came: 0 })]), 2);
    b.ships[0]!.x = -1.5;
    for (const s of b.ships) if (s.side === 1) s.x = 1.5;
    run(b, 200);
    expect(b.ships.filter((s) => s.side === 1 && s.out === 'sunk').length).toBeGreaterThan(0);
  });

  it('a torpedo runs to its ship, and a side\'s destroyers take the game\'s share off it', () => {
    const spread = (east: readonly string[]): number => {
      const b = newSeaBattle(plan([fleet(1, ['destroyer'], { attack: 1 })], [fleet(11, east, { attack: 0 })]), 6);
      b.ships[0]!.x = -3;
      b.ships[0]!.rule = { ...b.ships[0]!.rule, hard: 0 };
      for (const s of b.ships) if (s.side === 1) s.x = 3;
      for (let k = 0; k < 12 && b.torpedoes.length === 0; k++) stepSea(b, 1);
      expect(b.torpedoes.length).toBe(1);
      const t = b.torpedoes[0]!;
      // At the heavy ship, not the destroyer beside it.
      expect(b.ships[t.to - 1]!.rule.cls).toBe('bb');
      const at = { x: t.x, y: t.y };
      stepSea(b, 1);
      if (b.torpedoes.length > 0) expect(Math.hypot(b.torpedoes[0]!.x - at.x, b.torpedoes[0]!.y - at.y)).toBeGreaterThan(1);
      return t.dmg;
    };
    const bare = spread(['battleship']);
    expect(bare).toBeCloseTo((40 * SEA_FIRE_SCALE * TORPEDO_RELOAD) / FIRE_HOUR);
    expect(spread(['battleship', 'destroyer'])).toBeCloseTo(bare * (1 - SCREEN));
  });

  it('a carrier\'s squadrons strike once in the game\'s cycle, each a ship, for the game\'s damage', () => {
    const b = newSeaBattle(plan([fleet(1, ['carrier'], { wings: [{ unit: 'naval_bomber', aircraft: 24 }, { unit: 'naval_bomber', aircraft: 16 }] })], [fleet(11, ['battleship'], { attack: 0 })], 38), 3);
    const strikes: number[] = [];
    const bombs: number[] = [];
    for (let k = 0; k < STRIKE_FIRST + 2 * CARRIER_CYCLE * FIRE_HOUR + STRIKE_FLIGHT; k++) {
      stepSea(b, 1);
      for (const ev of b.events) {
        if (ev.kind === 'strike') strikes.push(b.minute);
        if (ev.kind === 'bombs') bombs.push(b.minute);
      }
    }
    const at = [0, 1, 2].map((k) => STRIKE_FIRST + k * CARRIER_CYCLE * FIRE_HOUR);
    expect(strikes).toEqual(at.flatMap((m) => [m, m]));
    expect(bombs).toEqual(at.flatMap((m) => [m + STRIKE_FLIGHT, m + STRIKE_FLIGHT]));
    expect(2000 - b.ships[1]!.hp).toBeCloseTo(3 * (24 + 16) * 20 * ARMOR_PEN);
    // With its carrier gone, no more.
    b.ships[0]!.out = 'sunk';
    const had = b.raids.length;
    run(b, CARRIER_CYCLE * FIRE_HOUR);
    expect(b.raids.length).toBe(had);
  });

  it('a carrier\'s squadrons lose no aircraft, as in the game\'s sea battle; a carrier sunk takes its squadrons in the world (R357)', () => {
    const wings = [{ unit: 'naval_bomber', aircraft: 24 }, { unit: 'naval_bomber', aircraft: 16 }];
    const b = newSeaBattle(plan([fleet(1, ['carrier', 'destroyer'], { wings })], [fleet(11, ['battleship', 'destroyer'])], 38), 5);
    let struck = 0;
    for (let k = 0; k < 6 * CARRIER_CYCLE * FIRE_HOUR; k++) {
      stepSea(b, 1);
      struck += b.events.filter((ev) => ev.kind === 'strike').length;
    }
    expect(struck, 'its squadrons struck').toBeGreaterThan(0);
    expect(b.fleets[0]!.wings, 'its squadrons as they came').toEqual(wings);
    // The result is of ships alone (ADR-1292): the world's air system loses the squadrons of a carrier it sank (PLAN 5.8j).
    if (!b.over) concede(b, 1);
    const r = seaResultOf(b)!;
    expect(r.fleets.every((f) => Object.keys(f).sort().join() === 'breaks,id,ships')).toBe(true);
  });

  it('a fleet under half the ships it came with breaks off: it fires no more, makes for its edge, and a holed ship of it is lost or saved whole', () => {
    const b = newSeaBattle(plan([fleet(1, ['destroyer', 'destroyer', 'destroyer', 'destroyer', 'destroyer'], { attack: 0 })], [fleet(11, ['battleship', 'battleship'])], 14), 8);
    let broke = -1;
    for (let k = 0; k < 400 && !b.over; k++) {
      stepSea(b, 1);
      if (broke < 0 && b.events.some((ev) => ev.kind === 'breaks')) {
        broke = b.minute;
        expect(b.ships.filter((s) => s.side === 0 && afloat(s)).length).toBe(2);
        expect(b.fleets[0]!.leaving).toBe(true);
      }
    }
    expect(broke).toBeGreaterThan(0);
    expect(b.over?.winner).toBe(1);
    const r = seaResultOf(b)!;
    expect(r.fleets[0]!.breaks).toBe(b.ships.some((s) => s.side === 0 && s.out === 'left'));
    expect(r.fleets[1]!.breaks).toBe(false);
    for (const s of b.ships) {
      expect(s.out === null || s.out === 'sunk' || s.out === 'left').toBe(true);
      // One that got away is whole; the winner's keep what they took.
      if (s.out === 'left') expect(s.hp).toBe(s.rule.hp);
    }
    // The player gives it up: every fleet of the side breaks off, and the battle is the other's.
    const given = newSeaBattle(seaPlanOf(sampleSea(2, ['ENG', 'GER'])).plan, 2);
    concede(given, 0);
    expect(given.fleets.filter((f) => f.side === 0).every((f) => f.leaving)).toBe(true);
    run(given, 400);
    expect(given.over?.winner).toBe(1);
    expect(seaResultOf(given)!.fleets.filter((f) => given.fleets.find((x) => x.id === f.id)!.side === 0 && f.ships.some((s) => s.ships > 0)).every((f) => f.breaks)).toBe(true);
  });

  it('both sides break off: the side with more of its ships left holds the water, and none of its fleets retreats (R365, ADR-1305)', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const b = newSeaBattle(seaPlanOf(sampleSea(seed, ['ENG', 'GER'])).plan, seed);
      // A few minutes of fire, then both give it up in the same minute.
      for (let k = 0; k < 40 && !b.over; k++) {
        thinkSea(b, 0);
        thinkSea(b, 1);
        stepSea(b, 1);
      }
      if (b.over) continue;
      const share = [shareLeft(b, 0), shareLeft(b, 1)];
      concede(b, 0);
      concede(b, 1);
      stepSea(b, 1);
      expect(b.over, `seed ${seed}`).not.toBeNull();
      const winner = share[0]! > share[1]! ? 0 : 1;
      expect(b.over!.winner).toBe(winner);
      const r = seaResultOf(b)!;
      for (const f of r.fleets) {
        const side = b.fleets.find((x) => x.id === f.id)!.side;
        expect(f.breaks, `seed ${seed}, fleet ${f.id}`).toBe(side !== winner && f.ships.some((s) => s.ships > 0));
      }
    }
  });

  it('an order by hand is the player\'s: the AI leaves that ship alone; a ship is not sent at what it cannot hurt', () => {
    const b = newSeaBattle(seaPlanOf(sampleSea(4, ['ENG', 'GER'])).plan, 4);
    const bb = b.ships.find((s) => s.side === 0 && s.rule.cls === 'bb')!;
    const dd = b.ships.find((s) => s.side === 0 && s.rule.cls === 'dd')!;
    orderMove(b, [bb.id], -30, 10);
    expect(bb.byHand).toBe(true);
    expect(bb.goal).toEqual({ x: -30, y: 10 });
    for (let k = 0; k < 40; k++) {
      thinkSea(b, 0);
      thinkSea(b, 1);
      stepSea(b, 1);
    }
    expect(bb.target).toBe(0);
    expect(Math.hypot(bb.x + 30, bb.y - 10)).toBeLessThan(1.5);
    // The AI's own are at the enemy.
    expect(dd.byHand).toBe(false);
    expect(b.ships[dd.target - 1]?.side).toBe(1);
    const sub = newSeaBattle(plan([fleet(1, ['battleship', 'destroyer'])], [fleet(11, ['submarine'])]), 1);
    const of = (cls: string): number => sub.ships.find((s) => s.rule.cls === cls)!.id;
    orderAttack(sub, [of('bb'), of('dd')], of('ss'));
    expect(sub.ships[of('bb') - 1]!.target).toBe(0);
    expect(sub.ships[of('dd') - 1]!.target).toBe(of('ss'));
    // Several ships sent to a place keep their order about it.
    const many = newSeaBattle(seaPlanOf(sampleSea(4, ['ENG', 'GER'])).plan, 4);
    const ids = many.ships.filter((s) => s.side === 0).map((s) => s.id);
    orderMove(many, ids, 0, 0);
    const goals = ids.map((id) => many.ships[id - 1]!.goal!);
    expect(new Set(goals.map((g) => `${g.x.toFixed(2)} ${g.y.toFixed(2)}`)).size).toBe(ids.length);
  });

  it('a battle is fought to an end, ship by ship, and its result is of the ships it was given', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const g = sampleSea(seed, ['ENG', 'GER']);
      const b = newSeaBattle(seaPlanOf(g).plan, seed);
      for (let k = 0; k < LIMIT_MINUTES + 5 && !b.over; k++) {
        thinkSea(b, 0);
        thinkSea(b, 1);
        stepSea(b, 1);
        // No fleet breaks off from a sea the enemy has left (ROADMAP R348, critic run 97: with the last enemy ship
        // gone the winner had "nothing that can hurt the enemy" and was sent home in the battle's last minute).
        if (b.events.some((ev) => ev.kind === 'breaks')) for (const side of [0, 1]) expect(b.ships.some((s) => s.side === side && afloat(s)), `seed ${seed}, minute ${b.minute}`).toBe(true);
        if (b.minute % 15 === 0) {
          for (const s of b.ships) {
            if (!afloat(s) || b.fleets[s.fleet]!.leaving) continue;
            expect(Math.abs(s.x)).toBeLessThanOrEqual(SEA_W / 2);
            expect(Math.abs(s.y)).toBeLessThanOrEqual(SEA_D / 2);
            expect(s.hp).toBeGreaterThan(0);
          }
        }
      }
      expect(b.over).not.toBeNull();
      const r = seaResultOf(b)!;
      expect(shareLeft(b, r.winner)).toBeGreaterThan(0);
      expect(r.fleets.map((f) => f.id).sort((x, y) => x - y)).toEqual(g.sides.flatMap((s) => s.fleets.map((f) => f.id)).sort((x, y) => x - y));
      const cmd = seaResultCommand(g, g.sides[0].fleets[0]!.id, r);
      expect(finiteCommand(cmd) && inRange(cmd, 100, 100)).toBe(true);
      for (const f of cmd.fleets) {
        const was = g.sides.flatMap((s) => s.fleets).find((x) => x.id === f.id)!;
        expect(f.ships.map((s) => s.e)).toEqual(was.ships.map((s) => s.e));
        for (const s of f.ships) {
          expect(s.ships === 0 || s.ships === 1).toBe(true);
          expect(s.wound).toBeGreaterThanOrEqual(0);
          expect(s.wound).toBeLessThan(1);
        }
      }
      const told = seaSummaryOf(g, r);
      expect(told.winner).toBe(r.winner);
      for (const s of [0, 1] as const) {
        expect(told.sides[s]!.before).toBe(b.ships.filter((x) => x.side === s).length);
        expect(told.sides[s]!.left).toBe(b.ships.filter((x) => x.side === s && x.out !== 'sunk').length);
      }
    }
  }, 120_000);

  it("God Mode's hand (R431): a ship more for a side, in a fleet that is none of the game's; it fights, and the result is of the game's ships alone", () => {
    const west = [fleet(1, ['destroyer', 'destroyer'])];
    const east = [fleet(11, ['cruiser_heavy', 'cruiser_light', 'destroyer', 'destroyer'])];
    // As the game gave it: the west is outgunned.
    const plain = newSeaBattle(plan(west, east), 5);
    run(plain, LIMIT_MINUTES, true);
    expect(plain.over!.winner).toBe(1);
    // With two battleships set down for the west, and a destroyer for the east past the field's edge.
    const b = newSeaBattle(plan(west, east), 5);
    const n = b.ships.length;
    const set = [addShip(b, 0, 'battleship', -6, -3), addShip(b, 0, 'battleship', -6, 3), addShip(b, 1, 'destroyer', 500, -500)];
    expect(b.ships.length).toBe(n + 3);
    set.forEach((s, k) => expect(s.id).toBe(n + 1 + k));
    expect(set.map((s) => [s.side, b.fleets[s.fleet]!.id, s.hp === s.rule.hp])).toEqual([[0, godFleetId(0), true], [0, godFleetId(0), true], [1, godFleetId(1), true]]);
    expect(b.fleets[set[0]!.fleet]!.came).toBe(2);
    // On the field, wherever it was asked for.
    expect(Math.abs(set[2]!.x)).toBeLessThanOrEqual(SEA_W / 2);
    expect(Math.abs(set[2]!.y)).toBeLessThanOrEqual(SEA_D / 2);
    run(b, LIMIT_MINUTES, true);
    expect(b.over!.winner).toBe(0);
    // The result: the game's fleets by their ids, each element once; nothing of God's.
    const r = seaResultOf(b)!;
    expect(r.fleets.map((f) => f.id)).toEqual([1, 11]);
    expect(r.fleets.flatMap((f) => f.ships.map((s) => s.e)).sort((p, q) => p - q)).toEqual([...west, ...east].flatMap((f) => f.ships.map((s) => s.e)).sort((p, q) => p - q));
  });

  it('its card writes the day as the land battle\'s does, and how long it has been fought (R489)', () => {
    expect(TEXT.clock(Date.UTC(1938, 10, 5, 12))).toBe('5 Nov 1938 · 12:00:00');
    expect(SEA_TEXT.clock('1938-11-05', 2)).toBe('5 Nov 1938 · 0 h 02 min');
    expect(SEA_TEXT.clock('1944-10-24', 125)).toBe('24 Oct 1944 · 2 h 05 min');
  });

  it('ships of a kind are counted in words: one, several, those of the line, and a hero by her name', () => {
    const rows = [{ unit: 'corvette', lost: 4, of: 5 }, { unit: 'ship_of_the_line', lost: 2, of: 4 }, { unit: 'frigate', lost: 1, of: 1 }, { unit: 'destroyer', lost: 0, of: 3 }, { unit: 'hero_yamato', lost: 1, of: 1 }];
    expect(SEA_TEXT.lostBy(rows)).toBe('4 of 5 corvettes, 2 of 4 ships of the line, 1 of 1 frigate, Yamato');
    expect(SEA_TEXT.picked(4, new Map([['cruiser_light', 2], ['battleship', 1], ['hero_yamato', 1]]))).toBe('4 ships picked: 2 light cruisers, 1 battleship, Yamato');
    expect(SEA_TEXT.picked(0, new Map())).toBe('No ship picked');
    expect(SEA_TEXT.hintGod('Ironclad', 'Britain')).toContain('set down an ironclad for Britain');
    expect(SEA_TEXT.hintGodTouch('Ship of the line', 'France')).toContain('set down a ship of the line for France');
  });
  it('a battle travels in an address and comes back the same; what the diorama has no ship for is left out and said', () => {
    const g = sampleSea(5, ['ENG', 'JAP']);
    expect(seaAddressOf(g).startsWith('#sea=')).toBe(true);
    expect(seaBattleOfAddress(seaAddressOf(g))).toEqual(g);
    expect(seaBattleOfAddress(`?sea=${encodeURIComponent(JSON.stringify(g))}`)).toEqual(g);
    expect(seaBattleOfAddress('?sea=1')).toBeNull();
    expect(seaBattleOfAddress('#sea=nonsense')).toBeNull();
    expect(seaBattleOfAddress('#game=1')).toBeNull();
    expect(wantsSea('', '?sea=1&seed=3')).toBe(true);
    expect(wantsSea(seaAddressOf(g), '')).toBe(true);
    expect(wantsSea('#game=x', '?map=ridge')).toBe(false);
    expect(seaTurned(g).sides[0]).toBe(g.sides[1]);
    const odd = JSON.parse(JSON.stringify(g)) as typeof g;
    odd.sides[0].fleets[0]!.ships.push({ e: 9999, unit: 'galley', ships: 1, wound: 0 });
    odd.sides[0].fleets[0]!.ships[0]!.wound = 0.4;
    const p = seaPlanOf(odd);
    expect(p.skipped).toEqual(['galley']);
    expect(p.plan.fleets[0][0]!.ships.length).toBe(g.sides[0].fleets[0]!.ships.length);
    // What a ship has taken already, it comes with.
    const b = newSeaBattle(p.plan, 1);
    const hurt = b.ships.find((s) => s.e === odd.sides[0].fleets[0]!.ships[0]!.e)!;
    expect(hurt.hp).toBeCloseTo(hurt.rule.hp * 0.6);
    // A side with nothing the diorama can sail is no battle.
    const none = JSON.parse(JSON.stringify(g)) as typeof g;
    none.sides[1].fleets = [];
    expect(seaBattleOfAddress(seaAddressOf(none))).toBeNull();
    // The page's own battles are of the game's squadrons.
    expect(g.sides.every((s) => s.fleets.every((f) => SQUADRON_IDS.includes(f.template)))).toBe(true);
  });
});
