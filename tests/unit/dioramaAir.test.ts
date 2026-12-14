/**
 * The battle diorama's air and arrivals (ADR-1278): what its AI does with its anti-aircraft guns, wings that fight
 * wings, formations that come up while a battle is on. The strikes themselves are in `dioramaBattle.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { thinkSide } from '../../src/app/diorama/ai';
import { concede, living, newBattle, resultOf, stepBattle, takeEvents, type Battle, type BattleEvent } from '../../src/app/diorama/battle';
import { fieldForces, parseForces, parseWings, type Forces, type Wings } from '../../src/app/diorama/forces';
import { canStand } from '../../src/app/diorama/land';
import { landOf } from '../../src/app/diorama/maps';
import { AA_REACH, AIR_FIRE, AIR_STRIKE, airRule, BATTLE_GROUP, BREAK_OFF } from '../../src/app/diorama/rules';
import { AIR_FIRE as GAME_AIR_FIRE } from '../../src/sim/systems/airCombat';
import { AIR_STRIKE as GAME_AIR_STRIKE } from '../../src/sim/systems/airSuperiority';

const TAGS = ['FRA', 'GER'] as const;
const two = parseForces('infantry_div*2', 1);
const guns = parseForces('infantry_div*2+anti_air*4', 101);
const cas = parseWings('close_support_group', 1);

type Plan = NonNullable<Parameters<typeof newBattle>[4]>;
const start = (seed: number, forces: readonly [Forces, Forces], air?: readonly [Wings, Wings], more: Plan = {}): Battle =>
  newBattle(landOf('ridge', seed), TAGS, BATTLE_GROUP, seed, { forces, ...(air ? { air } : {}), ...more });

/** Both AIs for so many hours; the events. */
function run(b: Battle, hours: number): BattleEvent[] {
  const out: BattleEvent[] = [];
  for (let h = 0; h < hours && !b.over; h++) {
    thinkSide(b, 0);
    thinkSide(b, 1);
    stepBattle(b, 1);
    out.push(...takeEvents(b));
  }
  return out;
}

describe('the diorama: the AI and its anti-aircraft guns (ADR-1278)', () => {
  /** How far ahead of its side's middle, toward the enemy's, each of a side's anti-aircraft guns stands; and how far from it. */
  const places = (b: Battle): { ahead: number; off: number; out: boolean }[] => {
    const mine = living(b, 1);
    const foes = living(b, 0);
    const mid = (list: typeof mine): { x: number; y: number } => ({ x: list.reduce((s, e) => s + e.x, 0) / list.length, y: list.reduce((s, e) => s + e.y, 0) / list.length });
    const c = mid(mine);
    const f = mid(foes);
    const gap = Math.hypot(f.x - c.x, f.y - c.y);
    return b.elements.filter((e) => e.side === 1 && e.rule.id === 'anti_air').map((e) => ({ ahead: ((e.x - c.x) * (f.x - c.x) + (e.y - c.y) * (f.y - c.y)) / gap, off: Math.hypot(e.x - c.x, e.y - c.y), out: e.out }));
  };

  it('with aircraft to fire at they stand behind their side\'s middle, in reach of what flies over it, and are not lost', () => {
    for (const seed of [1, 2]) {
      const b = start(seed, [two, guns], [cas, []], { weather: 'clear' });
      run(b, 120);
      expect(b.over).toBeNull();
      const at = places(b);
      expect(at).toHaveLength(2);
      for (const g of at) {
        expect(g.out).toBe(false);
        expect(g.ahead).toBeLessThan(0);
        expect(g.off).toBeLessThan(AA_REACH);
      }
    }
  }, 300_000);

  it('with none they fight as before: forward with the rifles', () => {
    const b = start(1, [two, guns], undefined, { weather: 'clear' });
    run(b, 120);
    expect(places(b).some((g) => g.out || g.ahead > 0)).toBe(true);
  }, 300_000);
});

describe('the diorama: wings against wings (ADR-1278)', () => {
  const fighters = parseWings('fighter_group', 101);
  const escorted = parseWings('close_support_group+fighter_group', 1);
  /** The battle's first `hours` with no AI: the balls stand, the wings come. */
  const stand = (b: Battle, hours: number): BattleEvent[] => {
    const out: BattleEvent[] = [];
    for (let h = 0; h < hours && !b.over; h++) {
      stepBattle(b, 1);
      out.push(...takeEvents(b));
    }
    return out;
  };
  const fights = (events: BattleEvent[]): Extract<BattleEvent, { type: 'airfight' }>[] => events.filter((e) => e.type === 'airfight');
  const bombed = (events: BattleEvent[]): number => events.flatMap((e) => (e.type === 'air' ? e.hits : [])).reduce((s, h) => s + h.men, 0);
  const plain = parseForces('infantry_div*2', 101);

  it('the figures are the game\'s; a fighter has the game\'s fire at aircraft and does not bomb', () => {
    expect(AIR_FIRE).toBe(GAME_AIR_FIRE);
    expect(AIR_STRIKE).toBe(GAME_AIR_STRIKE);
    expect(airRule('fighter')).toMatchObject({ aa: 25, fighter: true });
    expect(airRule('close_air_support').fighter).toBe(false);
    // Fighters alone: no one to meet, nothing bombed.
    expect(stand(start(3, [two, plain], [parseWings('fighter_group', 1), []], { weather: 'clear' }), 30).filter((e) => e.type === 'air' || e.type === 'airfight')).toEqual([]);
  });

  it('the two sides\' wings meet before either bombs, and neither fires first: the wings changed about, the losses are', () => {
    const a = start(3, [two, plain], [cas, fighters], { weather: 'clear' });
    const b = start(3, [two, plain], [parseWings('fighter_group', 1), parseWings('close_support_group', 101)], { weather: 'clear' });
    const fa = fights(stand(a, 9));
    const fb = fights(stand(b, 9));
    expect(fa).toHaveLength(1);
    expect(fa[0]!.aircraft).toEqual([cas[0]!.aircraft, fighters[0]!.aircraft]);
    expect(fb[0]!.lost[0]).toBeCloseTo(fa[0]!.lost[1], 12);
    expect(fb[0]!.lost[1]).toBeCloseTo(fa[0]!.lost[0], 12);
    // The game's rule, for the hours they fight: aircraft x aa x AIR_FIRE, over the target's defence and hit points.
    const f = airRule('fighter');
    const c = airRule('close_air_support');
    expect(fa[0]!.lost[0] / fa[0]!.lost[1]).toBeCloseTo((fighters[0]!.aircraft * f.aa) / c.defense / c.hpPerUnit / ((cas[0]!.aircraft * c.aa) / f.defense / f.hpPerUnit), 9);
    expect(fa[0]!.lost[0]).toBeGreaterThan(fa[0]!.lost[1] * 5);
  });

  it('fighters over a side keep the bombs off it: the strike wing is driven home; an escort keeps it flying', () => {
    const open = stand(start(3, [two, plain], [cas, []], { weather: 'clear' }), 60);
    const coveredBattle = start(3, [two, plain], [cas, fighters], { weather: 'clear' });
    const covered = stand(coveredBattle, 60);
    const escortedBattle = start(3, [two, plain], [escorted, fighters], { weather: 'clear' });
    const withEscort = stand(escortedBattle, 60);
    expect(bombed(covered)).toBeLessThan(bombed(open) * 0.5);
    expect(bombed(withEscort)).toBeGreaterThan(bombed(covered));
    const wing = coveredBattle.air[0][0]!;
    expect(wing.off).toBe(true);
    expect(wing.start - wing.aircraft).toBeGreaterThanOrEqual(wing.start * BREAK_OFF);
    // A wing that has turned home meets no one: the fights end with it.
    expect(fights(covered).length).toBeLessThan(fights(withEscort).length);
    // Holding less of the air, its first bombs are worth less than the same wing's unopposed, by more than its losses.
    const first = (events: BattleEvent[]): number => bombed(events.slice(0, events.findIndex((e) => e.type === 'air') + 1));
    const left = (cas[0]!.aircraft - fights(covered)[0]!.lost[0]) / cas[0]!.aircraft;
    expect(first(covered)).toBeLessThan(first(open) * left);
    expect(first(covered)).toBeGreaterThan(first(open) * left * (1 - AIR_STRIKE) * 0.9);
  });
});

describe('the diorama: formations that come up while a battle is on (ADR-1278)', () => {
  const late = parseForces('infantry_div+infantry_div@0.6>24', 101);

  it('a formation on the march is read from the text, and counts for the scale: a ball means the same all battle', () => {
    expect(late.map((f) => f.arrives ?? 0)).toEqual([0, 24]);
    expect(late[1]!.org).toBe(0.6);
    expect(fieldForces([two, parseForces('infantry_div', 101)]).scale).toBe(2);
    const f = fieldForces([two, parseForces('infantry_div*2+infantry_div*2>24', 101)]);
    expect(f.scale).toBe(3);
    expect(f.balls[1].filter((x) => x.arrives === 24).length).toBeGreaterThan(15);
    expect(f.balls[1].length).toBeLessThanOrEqual(40);
  });

  it('it is not on the field until its hour; then it comes in at its side\'s edge, with its own org, its men its side\'s', () => {
    const b = start(2, [two, late]);
    const first = living(b, 1).length;
    expect(first).toBe(14);
    expect(b.arrivals).toHaveLength(14);
    const men = b.sides[1].men;
    const events: BattleEvent[] = [];
    for (let h = 0; h < 23; h++) {
      stepBattle(b, 1);
      events.push(...takeEvents(b));
    }
    expect(events.some((e) => e.type === 'reserve')).toBe(false);
    expect(b.elements.filter((e) => e.side === 1)).toHaveLength(first);
    stepBattle(b, 1);
    expect(takeEvents(b)).toContainEqual({ type: 'reserve', side: 1, count: 14 });
    const came = b.elements.filter((e) => e.formation === 102);
    expect(came).toHaveLength(14);
    expect(b.arrivals).toEqual([]);
    for (const e of came) {
      expect(e.lead).toBe(0.6);
      expect(e.x).toBeGreaterThan(b.land.w / 2 - 6);
      expect(canStand(b.land, e.rule, e.x, e.y)).toBe(true);
    }
    expect(b.sides[1].men).toBeCloseTo(men * 2, 6);
  });

  it('a battle over before its hour: it does not come, lost nothing, and is in the result as it was', () => {
    const b = start(2, [two, late]);
    for (let h = 0; h < 5; h++) stepBattle(b, 1);
    concede(b, 1);
    stepBattle(b, 1);
    for (let h = 0; h < 40; h++) stepBattle(b, 1);
    expect(b.elements.filter((e) => e.formation === 102)).toEqual([]);
    const r = resultOf(b)!.formations;
    expect(r.find((f) => f.id === 102)).toEqual({ id: 102, side: 1, elements: late[1]!.elements, men: r.find((f) => f.id === 101)!.men, lost: 0, org: 0.6, retreats: true, arrived: false });
    expect(r.filter((f) => f.id !== 102).every((f) => f.arrived)).toBe(true);
    // One too small for a ball of its own is told by its hour all the same.
    const small = parseForces('infantry_div*2+anti_air>24+anti_air*3>24', 101);
    const s = start(2, [two, small]);
    const none = small.filter((f) => (f.arrives ?? 0) > 0 && !s.arrivals.some((a) => a.formation === f.id));
    expect(none.length).toBeGreaterThan(0);
    stepBattle(s, 1);
    concede(s, 1);
    stepBattle(s, 1);
    for (const f of none) {
      const gun = resultOf(s)!.formations.find((x) => x.id === f.id)!;
      expect(gun).toMatchObject({ arrived: false, lost: 0, org: 1 });
      expect(gun.elements).toEqual(f.elements);
    }
  });

  it('a side with no ball on the field has lost, whatever is on the march', () => {
    const b = start(2, [two, parseForces('infantry_div>24', 101)]);
    expect(living(b, 1)).toEqual([]);
    stepBattle(b, 1);
    expect(b.over).toMatchObject({ winner: 0, reason: 'destroyed' });
    expect(resultOf(b)!.formations.find((f) => f.id === 101)).toMatchObject({ arrived: false, lost: 0, retreats: true });
  });

  it('a lander\'s later wave comes in over its beach', () => {
    for (const lander of [0, 1] as const) {
      const holder = lander === 0 ? 1 : 0;
      const wave = parseForces('infantry_div+infantry_div>12', 1);
      const held = parseForces('infantry_div', 101);
      const b = newBattle(landOf('coast', 8, lander === 1), TAGS, BATTLE_GROUP, 8, { forces: lander === 0 ? [wave, held] : [held, wave], defender: holder, landing: lander });
      for (let h = 0; h < 12; h++) stepBattle(b, 1);
      const came = b.elements.filter((e) => e.side === lander).slice(-14);
      expect(b.arrivals).toEqual([]);
      expect(b.elements.filter((e) => e.side === lander)).toHaveLength(28);
      for (const e of came) expect(canStand(b.land, e.rule, e.x, e.y)).toBe(true);
    }
  });
});

describe('the diorama: a wing that flies cover (ADR-1279)', () => {
  it('a bomber on patrol meets the enemy\'s wings and does not bomb', () => {
    const plain = parseForces('infantry_div*2', 101);
    const patrol: Wings = cas.map((w) => ({ ...w, cover: true }));
    const b = start(3, [two, plain], [patrol, parseWings('fighter_group', 101)], { weather: 'clear' });
    const events: BattleEvent[] = [];
    for (let h = 0; h < 30; h++) {
      stepBattle(b, 1);
      events.push(...takeEvents(b));
    }
    expect(events.some((e) => e.type === 'airfight')).toBe(true);
    expect(events.some((e) => e.type === 'air')).toBe(false);
  });
});
