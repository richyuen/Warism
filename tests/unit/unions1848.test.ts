import { describe, expect, it } from 'vitest';
import { Refusal } from '../../src/shared/commands';
import { Bond, EventKind, JoinedBy } from '../../src/shared/events';
import { oddsOf, strengths, tooMany, warTarget } from '../../src/sim/ai/strategic';
import { AiLayer } from '../../src/sim/ai/layers';
import { SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { capitalCell } from '../../src/sim/systems/capitals';
import { annexNation, makePuppet } from '../../src/sim/systems/puppets';
import { reviveNation } from '../../src/sim/systems/revival';
import { spawnRebels } from '../../src/sim/systems/revolts';
import { fairGame, forItsLife, hasCause, settle, termsOf, wantsOf } from '../../src/sim/systems/settlement';
import { callSides, declareWar, defenderOf, forceWar, lapsePledges, makePeace, noteCapitalCaptured, whyNotWar } from '../../src/sim/systems/war';
import { daringOf, friendsOf, isOpen, keepersOf, keepsApart, pull, shareOf, stateOf, type Union, unionSystem } from '../../src/sim/unions';
import type { NationStat } from '../../src/shared/protocol';
import type { War } from '../../src/sim/wars';
import { wantedBy, wants } from '../../src/sim/warfare';
import { navOf, type World } from '../../src/sim/world';
import { SimServer } from '../../src/worker/server';
import { loadAssets } from '../../tools/headless/assets';
import { assets1938 } from '../helpers/earth';
import { id1848 as id, nameBreaks, tag1848 } from '../helpers/risingInvariants';
import { UnionBook } from '../helpers/unionInvariants';

// ROADMAP R529, ADR-1419: the states of one people unite round the one that leads them, once who keeps them apart is beaten.

const world = (seed = 1): World => new Sim({ scenario: '1848', seed, assets: loadAssets('1848', 'S'), options: { size: 'S' } }).world;
const union = (w: World, key: string): Union => w.unions!.list.find((u) => u.key === key)!;
/** The world in which those of the file's `stands` never join of themselves (1), or all of them do (0): the seed draws it (ROADMAP R555, `causes1848.test.ts`). */
const standing = (w: World, share: 0 | 1): World => {
  for (const u of w.unions!.list) (u as { stands: ReadonlyMap<number, number> }).stands = new Map([...u.stands.keys()].map((s) => [s, share]));
  return w;
};
const prov = (w: World, code: string): number => w.risings!.province(code);
/** A province of state `t`'s that is not its capital's. */
const besideSeat = (w: World, t: string): number => {
  const { centre, nodeOf } = navOf(w).graph;
  const p = [...centre].slice(0, w.provinces.count).findIndex((c, q) => q > 0 && c >= 0 && w.cells.owner[c] === id(t) && q !== nodeOf[capitalCell(w, id(t))]);
  expect(p, t).toBeGreaterThan(0);
  return p;
};
const holderOf = (w: World, p: number): number => w.cells.owner[navOf(w).graph.centre[p]!]!;
const PRICE = ['FRA-5302', 'FRA-5341', '48-nice'];
const LOMBARDY = ['ITA-5450', 'ITA-5452', 'ITA-5444', 'ITA-5443', 'ITA-5445', 'ITA-5447', 'ITA-5448'];

/** The first hour of month `m` (0: January 1848). */
const month = (w: World, m: number): void => {
  (w as { tick: number }).tick = (Date.UTC(1848, m, 1) - Date.UTC(1848, 0, 1)) / 3_600_000;
};
/** Months go by, with nothing but the unions' system. */
function months(w: World, from: number, to: number): void {
  for (let m = from; m < to; m++) {
    month(w, m);
    unionSystem(w);
  }
}
const rows = (w: World, kind: number): number[][] => {
  const out: number[][] = [];
  for (let i = 0; i < w.out.events.length; i += 6) if (w.out.events[i + 1] === kind) out.push(w.out.events.slice(i, i + 6));
  return out;
};
/** France stands by Sardinia from January 1851 on, the Holy Alliance no more. */
function pact(w: World, key = 'italy'): void {
  month(w, 36);
  for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
  w.united = w.unions!.list.map((u) => ({ beaten: [], friend: u.key === key ? 1 : 0, until: u.key === key ? w.tick + 2 * 8760 : 0 }));
}
const war = (w: World, a: string, d: string): War => {
  const x = declareWar(w, id(a), id(d));
  expect(x).not.toBeNull();
  return x!;
};
/** Nation `n` stands on every cell of the provinces that is of land. */
function hold(w: World, n: number, codes: readonly string[]): void {
  const of = new Set(codes.map((c) => prov(w, c)));
  for (let c = 0; c < w.cells.province.length; c++) if (of.has(w.cells.province[c]!) && w.cells.owner[c] !== 0) w.setController(c, n);
}
const names = (l: readonly number[]): string[] => l.map(tag1848).sort();
/** The way to a union open: its first keeper beaten, its pledges gone, as after a peace. */
function open(w: World, key: string): void {
  const u = union(w, key);
  const g = u.against[0]!;
  w.united = w.unions!.list.map((x) => ({ beaten: x === u ? [g] : [], friend: 0, until: 0 }));
  w.alliances.guarantees = w.alliances.guarantees.filter((x) => !(x.guarantor === g && u.states.includes(x.target)));
}

describe('who keeps a people apart', () => {
  it('Austria the princes of Italy and Germany, the Tsar and the Sultan the principalities; nobody in 1938', () => {
    const w = world();
    for (const s of union(w, 'italy').states) expect(names(keepersOf(w, union(w, 'italy'), s)), tag1848(s)).toEqual(['HAB']);
    for (const s of union(w, 'germany').states) expect(names(keepersOf(w, union(w, 'germany'), s)), tag1848(s)).toEqual(['HAB']);
    expect(names(keepersOf(w, union(w, 'romania'), id('MLV')))).toEqual(['OTT', 'RUE']);
    expect(new Sim({ scenario: '1938', seed: 1, assets: assets1938(1024), options: { size: 'S' } }).world.unions).toBeNull();
  });

  it('is a cause of war to the lead, and to nobody else', () => {
    const w = world();
    const [PRE, HAB, SRD, BAV, FRA] = ['PRE', 'HAB', 'SRD', 'BAV', 'FRA'].map(id) as [number, number, number, number, number];
    expect(wantsOf(w, PRE, HAB)).toBe(false);
    expect(hasCause(w, PRE, HAB)).toBe(true);
    expect(keepsApart(w, SRD, HAB)).toBe(true);
    for (const n of [BAV, FRA, HAB]) expect(keepsApart(w, n, HAB)).toBe(false);
    expect(keepsApart(w, PRE, FRA)).toBe(false);
    // Nor to a lead that is another's.
    makePuppet(w, FRA, SRD, 50);
    expect(keepsApart(w, SRD, HAB)).toBe(false);
  });

  it('once it is beaten the lead wants its people\'s land, and whoever guards one of its states still keeps that one from it', () => {
    const w = world();
    const [FRA, PAP, SRD, HAB, NAP, TUS] = ['FRA', 'PAP', 'SRD', 'HAB', 'NAP', 'TUS'].map(id) as [number, number, number, number, number, number];
    makePuppet(w, FRA, PAP, 50);
    expect(names(keepersOf(w, union(w, 'italy'), PAP))).toEqual(['FRA', 'HAB']);
    expect(isOpen(w, union(w, 'italy'))).toBe(false);
    expect(hasCause(w, SRD, NAP)).toBe(false);
    open(w, 'italy');
    expect(isOpen(w, union(w, 'italy'))).toBe(true);
    expect(names(keepersOf(w, union(w, 'italy'), PAP))).toEqual(['FRA']);
    expect(keepersOf(w, union(w, 'italy'), TUS)).toEqual([]);
    expect(keepsApart(w, SRD, HAB)).toBe(false);
    // Naples and Palermo, Rome and Florence, and what Austria has: all Italy but what the file leaves out, and nobody else wants it so.
    expect(hasCause(w, SRD, NAP)).toBe(true);
    for (const c of ['ITA-5409', 'ITA-5422', 'ITA-5450', 'ITA-5467']) expect(wants(w, SRD, prov(w, c)), c).toBe(true);
    for (const c of ['ITA-5460', '48-gorizia', '48-corsica']) expect(wantedBy(w, HAB).includes(prov(w, c)) || !union(w, 'italy').land.includes(prov(w, c)), c).toBe(true);
    expect(wants(w, FRA, prov(w, 'ITA-5409'))).toBe(false);
    // Rome's overlord beaten by its side, nobody.
    w.united[0]!.beaten.push(FRA);
    expect(keepersOf(w, union(w, 'italy'), PAP)).toEqual([]);
  });
});

describe('a friend', () => {
  it('offers its help on some day the seed draws, for two years, and it is told', () => {
    const at = [1, 2, 3, 4, 5, 6].map((seed) => {
      const w = world(seed);
      for (const f of union(w, 'italy').friends) (f as { ever: number }).ever = 1; // in the games in which it ever does (`causes1848.test.ts`)
      for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
      w.out.events.length = 0;
      for (let m = 0; m < 360; m++) {
        months(w, m, m + 1);
        const [row] = rows(w, EventKind.FriendStands).filter((r) => r[3] === id('SRD'));
        if (!row) continue;
        expect(row.slice(2, 5)).toEqual([id('FRA'), id('SRD'), id('HAB')]);
        expect(stateOf(w, union(w, 'italy'))).toMatchObject({ friend: 1, until: w.tick + 2 * 8760 });
        expect(friendsOf(w, id('SRD'), [id('HAB')])).toEqual([id('FRA')]);
        months(w, m + 1, m + 26);
        return m;
      }
      return -1;
    });
    // One year in eight: never in the same month on every seed, and in thirty years on nearly every one.
    expect(new Set(at).size).toBeGreaterThan(3);
    expect(at.filter((m) => m >= 0).length).toBeGreaterThanOrEqual(5);
  });

  it('is none while it is at war, beaten itself, bound to the other, or its diplomacy the player\'s', () => {
    const [FRA, HAB, SRD, ESP] = ['FRA', 'HAB', 'SRD', 'ESP'].map(id) as [number, number, number, number];
    const stands = (change: (w: World) => void): boolean => {
      const w = world();
      pact(w);
      expect(friendsOf(w, SRD, [HAB])).toEqual([FRA]);
      change(w);
      return friendsOf(w, SRD, [HAB]).length > 0;
    };
    expect(stands(() => undefined)).toBe(true);
    expect(stands((w) => void declareWar(w, FRA, ESP))).toBe(false);
    expect(stands((w) => void w.wars.losses.push({ n: FRA, of: 1e6, km2: 1e4, untilTick: w.tick + 8760 }))).toBe(false);
    expect(stands((w) => void w.alliances.create(FRA, [HAB], 'alliance.defensive', 50))).toBe(false);
    expect(stands((w) => void w.wars.truces.push({ a: FRA, b: HAB, untilTick: w.tick + 8760 }))).toBe(false);
    expect(stands((w) => {
      w.settings.player = FRA;
      w.playerAi &= ~AiLayer.diplomacy;
    })).toBe(false);
    expect(stands((w) => makePuppet(w, ESP, SRD, 50))).toBe(false);
    expect(stands((w) => month(w, 61))).toBe(false); // the two years are over
  });

  it('comes to the war with whom it stands against, whichever of the two declares it, and to no other', () => {
    for (const [a, d, side] of [['SRD', 'HAB', 0], ['HAB', 'SRD', 1], ['SRD', 'TUS', 0]] as const) {
      const w = world();
      expect(callSides(w, id(a), id(d))[side]).not.toContain(id('FRA'));
      pact(w);
      w.out.events.length = 0;
      const x = war(w, a, d);
      expect(x.sides[side], `${a} on ${d}`).toContain(id('FRA'));
      expect(rows(w, EventKind.WarJoined).filter((r) => r[2] === id('FRA'))).toEqual([[w.tick, EventKind.WarJoined, id('FRA'), id('SRD'), NaN, JoinedBy.friend]]);
    }
    const w = world();
    pact(w);
    expect(callSides(w, id('SRD'), id('NAP'))[0]).toEqual([id('SRD')]);
  });

  it('is weighed whole by who thinks of the war: Sardinia dares it with France, and not alone', () => {
    const w = world();
    const [SRD, HAB, FRA] = ['SRD', 'HAB', 'FRA'].map(id) as [number, number, number];
    pact(w);
    const str = strengths(w);
    // Beside Austria stand the princes it guards whose land borders on Sardinia's.
    const guards = callSides(w, SRD, HAB)[1];
    expect(names(guards)).toEqual(['HAB', 'PMA', 'TUS']);
    expect(oddsOf(w, SRD, HAB)).toBeCloseTo((str[SRD]! + str[FRA]!) / guards.reduce((s, n) => s + str[n]!, 0), 9);
    expect([tooMany(w, SRD, HAB), tooMany(w, FRA, HAB)]).toEqual([false, true]);
    const target = (): number => warTarget(w, SRD, [HAB], (t) => str[SRD]! + (friendsOf(w, SRD, [t]).length > 0 ? str[FRA]! : 0), () => str[HAB]!, 0, 0);
    expect(target()).toBe(HAB);
    w.united = [];
    expect(oddsOf(w, SRD, HAB)).toBeLessThan(0.4);
    expect(tooMany(w, SRD, HAB)).toBe(true);
    expect(target()).toBe(0);
  });

  it('and for its union a lead dares what is the seed\'s, from nine to ten on, which it does not for land', () => {
    const w = world();
    const [PRE, HAB, DEN] = ['PRE', 'HAB', 'DEN'].map(id) as [number, number, number];
    for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
    w.alliances.guarantees = [];
    const f = w.formations.cols;
    /** Nation `n` has an army of `share` of another's men, and no fleet. */
    const cut = (n: number, other: number, share: number): void => {
      const men = share * strengths(w)[other]!;
      const its: number[] = [];
      w.formations.forEach((i) => void (f.nation[i] === n && (w.isFleet(i) ? (f.nation[i] = 0) : its.push(i))));
      for (const i of its) f.strength[i] = men / its.length;
    };
    // A game in which it dares even odds or worse, and one in which it wants a tenth more: less than for land.
    const germany = w.unions!.list.find((u) => u.key === 'germany')!;
    const dares = (seed: number): number => ((w as { seed: number }).seed = seed) && daringOf(w, germany)!;
    const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
    const [bold, wary] = [seeds.find((s) => dares(s) < 1.03)!, seeds.find((s) => dares(s) > 1.07 && dares(s) < 1.2)!];
    expect(w.warfare!.odds).toBe(1.25);
    for (const seed of [bold, wary]) {
      const its = dares(seed);
      for (const [odds, no] of [[its + 0.02, false], [its - 0.02, true]] as const) {
        cut(HAB, PRE, 1 / odds);
        cut(DEN, PRE, 1 / odds);
        expect([oddsOf(w, PRE, HAB), oddsOf(w, PRE, DEN)].map((x) => Math.round(x * 100) / 100)).toEqual([odds, odds].map((x) => Math.round(x * 100) / 100));
        expect([tooMany(w, PRE, HAB), tooMany(w, PRE, DEN)], `${seed}: ${odds}`).toEqual([no, true]);
      }
    }
  });

  it('its offer is saved with the game, and who was beaten', () => {
    const sim = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    const w = sim.world;
    pact(w);
    w.united[1]!.beaten.push(id('HAB'), id('FRA'));
    const save = sim.save();
    const back = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    expect(back.world.united).toEqual([]);
    back.load(save);
    expect(back.world.united).toEqual(w.united);
    expect(back.hash()).toBe(sim.hash());
  });
});

describe('a war on a small state that a power guarantees', () => {
  it('is that power\'s, which leads its side: Sardinia on Modena is at war with Austria', () => {
    const w = world();
    pact(w);
    const [HAB, SRD, MOD, FRA, TUS, BAV] = ['HAB', 'SRD', 'MOD', 'FRA', 'TUS', 'BAV'].map(id) as [number, number, number, number, number, number];
    expect(defenderOf(w, SRD, MOD)).toBe(HAB);
    expect(callSides(w, SRD, MOD).map((s) => s[0])).toEqual([SRD, HAB]);
    expect(callSides(w, SRD, MOD)[1]).toContain(MOD);
    w.out.events.length = 0;
    const x = declareWar(w, SRD, MOD)!;
    expect(x.sides.map((s) => s[0])).toEqual([SRD, HAB]);
    expect(rows(w, EventKind.WarDeclared).map((r) => r.slice(2, 4))).toEqual([[SRD, HAB]]);
    expect(rows(w, EventKind.WarJoined).filter((r) => r[2] === MOD).map((r) => [r[3], r[5]])).toEqual([[HAB, JoinedBy.league]]);
    // Modena overrun, Austria is not beaten: at an even score the peace gives nothing.
    hold(w, SRD, ['ITA-5361', 'ITA-5360']);
    noteCapitalCaptured(w, SRD, MOD);
    expect(x.capitalBonus).toBe(0);

    // Bavaria is no small state and leads its own; Naples has no protector; a rising's or a vassal's own war calls nobody.
    const v = world();
    pact(v);
    expect([defenderOf(v, FRA, BAV), defenderOf(v, SRD, id('NAP'))]).toEqual([BAV, id('NAP')]);
    expect(callSides(v, SRD, MOD, true)[1]).toEqual([MOD]);
    // So a truce or a bond with the protector covers it too; but for a rising's or a vassal's own war, which calls nobody.
    expect([defenderOf(v, id('PRE'), id('NAS')), whyNotWar(v, id('PRE'), id('NAS'))]).toEqual([HAB, Refusal.None]);
    v.wars.truces.push({ a: Math.min(HAB, SRD), b: Math.max(HAB, SRD), untilTick: v.tick + 1000 });
    expect([whyNotWar(v, SRD, MOD), whyNotWar(v, SRD, MOD, true)]).toEqual([Refusal.Truce, Refusal.None]);
    expect(declareWar(v, SRD, MOD)).toBeNull();
    // The player's war breaks that truce, as it would one with Modena.
    v.out.events.length = 0;
    expect(forceWar(v, SRD, MOD)).toBe(Refusal.None);
    expect(rows(v, EventKind.BondsBroken).map((r) => r[5])).toEqual([Bond.truce]);
    expect(v.wars.atWar(SRD, HAB)).toBe(true);
    // At war with the protector already, it is the small state's own.
    expect(callSides(v, SRD, TUS)[1]).toEqual([TUS]);
    const u = world();
    expect([defenderOf(u, id('PRE'), id('NAS')), whyNotWar(u, id('PRE'), id('NAS'))]).toEqual([HAB, Refusal.Allied]); // the Holy Alliance
    expect(defenderOf(u, id('BAD'), id('HOH'))).toBe(id('HOH')); // Austria and Prussia guarantee Baden as well
    // Of two that guarantee it the one that borders on it or on the attacker, then the stronger.
    pact(u);
    expect(defenderOf(u, FRA, id('NAS'))).toBe(id('PRE'));
    u.alliances.guarantees.push({ guarantor: id('RUE'), target: MOD });
    expect(defenderOf(u, SRD, MOD)).toBe(HAB);
  });
});

describe('a peace', () => {
  it('that the lead\'s side won ends the say of who kept its people apart, for good', () => {
    const w = world();
    pact(w);
    const [HAB, SRD, TUS, BAV] = ['HAB', 'SRD', 'TUS', 'BAV'].map(id) as [number, number, number, number];
    const x = war(w, 'SRD', 'HAB');
    hold(w, SRD, LOMBARDY);
    x.score = 60;
    w.out.events.length = 0;
    settle(w, x);
    expect(rows(w, EventKind.KeeperBeaten)).toEqual([[w.tick, EventKind.KeeperBeaten, HAB, SRD, 1, NaN]]);
    expect(stateOf(w, union(w, 'italy')).beaten).toEqual([HAB]);
    expect(keepersOf(w, union(w, 'italy'), TUS)).toEqual([]);
    expect(w.alliances.guarantorsOf(TUS)).not.toContain(HAB);
    expect(keepsApart(w, SRD, HAB)).toBe(false);
    // The Germans' lead was not in it: Austria's word there stands.
    expect(w.alliances.guarantorsOf(BAV)).toContain(HAB);
    expect(keepsApart(w, id('PRE'), HAB)).toBe(true);
  });

  it('gives nothing up where nothing was given, nor of who only came along, nor where another won and the lead\'s side alone counts', () => {
    const w = world();
    pact(w);
    const [HAB, SRD] = ['HAB', 'SRD'].map(id) as [number, number];
    const white = war(w, 'SRD', 'HAB');
    white.score = 5;
    settle(w, white);
    expect(stateOf(w, union(w, 'italy')).beaten).toEqual([]);

    // France's own war on Austria: the Germans' lead was not in it. To the Italians it is all one who beats it (R555: in 1866 it was Prussia).
    const v = world();
    pact(v);
    v.united = [];
    const own = war(v, 'FRA', 'HAB');
    own.score = 60;
    settle(v, own);
    expect(v.wars.losses.map((l) => l.n)).toContain(HAB);
    expect([stateOf(v, union(v, 'germany')).beaten, stateOf(v, union(v, 'italy')).beaten]).toEqual([[], [HAB]]);

    // Bavaria's war, to which Austria came and lost no land: not its defeat.
    const u = world();
    pact(u);
    const bavarian = war(u, 'SRD', 'BAV');
    expect(bavarian.sides[1][0]).toBe(id('BAV'));
    expect(bavarian.sides[1]).toContain(HAB);
    bavarian.score = 60;
    settle(u, bavarian);
    expect(stateOf(u, union(u, 'italy')).beaten).toEqual([]);
    expect(SRD).toBeGreaterThan(0);
  });

  it('of a rising with the lead beside it too; and the pledges that war broke stand again, but Austria\'s to the Italians', () => {
    const [HAB, LOM, SRD, PMA, BAV] = ['HAB', 'LOM', 'SRD', 'PMA', 'BAV'].map(id) as [number, number, number, number, number];
    const after = (score: number): World => {
      const w = world();
      expect(reviveNation(w, LOM, LOMBARDY.map((c) => prov(w, c)), false)).toBe(true);
      const x = war(w, 'LOM', 'HAB');
      x.sides[0] = [LOM, SRD, PMA];
      x.sides[1] = [HAB];
      const lapsed = lapsePledges(w, x.sides[0], x.sides[1]).map((g): [number, number] => [g.guarantor, g.target]);
      expect(lapsed).toEqual([[HAB, PMA]]);
      w.alliances.guarantees = w.alliances.guarantees.filter((g) => !(g.guarantor === HAB && g.target === BAV));
      x.rising = { of: LOM, friends: [SRD, PMA], end: 'land', lapsed: [...lapsed, [HAB, BAV]] };
      x.score = score;
      makePeace(w, x);
      expect(w.alliances.guarantorsOf(BAV)).toContain(HAB);
      return w;
    };
    const won = after(60);
    expect(stateOf(won, union(won, 'italy')).beaten).toEqual([HAB]);
    expect(names(won.alliances.guarantorsOf(PMA))).toEqual([]);
    const white = after(0);
    expect(stateOf(white, union(white, 'italy')).beaten).toEqual([]);
    expect(names(white.alliances.guarantorsOf(PMA))).toEqual(['HAB']);
  });

  it('of anybody\'s with the Tsar or the Sultan lets the principalities unite', () => {
    const w = world();
    pact(w);
    const [OTT, WLC] = ['OTT', 'WLC'].map(id) as [number, number];
    const x = war(w, 'RUE', 'OTT');
    x.score = 60;
    w.out.events.length = 0;
    settle(w, x);
    expect(rows(w, EventKind.KeeperBeaten)).toEqual([[w.tick, EventKind.KeeperBeaten, OTT, WLC, 3, NaN]]);
    expect(keepersOf(w, union(w, 'romania'), id('MLV'))).toEqual([]);
    // They stay the Sultan's vassals, the two under one overlord.
    expect(w.nations.cols.overlord[id('MLV')]).toBe(OTT);
  });

  it('pays the friend its price, where the lead has land by it: Savoy and Nice are France\'s own from then on', () => {
    const [FRA, SRD] = ['FRA', 'SRD'].map(id) as [number, number];
    const w = world();
    pact(w);
    const x = war(w, 'SRD', 'HAB');
    hold(w, FRA, LOMBARDY);
    x.score = 60;
    const land = w.landCounts().owned[SRD]!;
    w.out.events.length = 0;
    settle(w, x);
    // What France's army stood on in Lombardy is Sardinia's, which wants it.
    expect(holderOf(w, prov(w, 'ITA-5450'))).toBe(SRD);
    expect(rows(w, EventKind.FriendPaid)).toEqual([[w.tick, EventKind.FriendPaid, FRA, SRD, 1, NaN]]);
    for (const c of PRICE) {
      const p = prov(w, c);
      expect(holderOf(w, p), c).toBe(FRA);
      expect(w.provinces.core[p], c).toBe(FRA);
      expect(wants(w, SRD, p), c).toBe(false);
    }
    expect(w.landCounts().owned[SRD]!).toBeGreaterThan(land);
    expect(stateOf(w, union(w, 'italy')).friend).toBe(0);

    // Money alone: no land for Sardinia, and none of Sardinia's for France.
    const v = world();
    pact(v);
    const y = war(v, 'SRD', 'HAB');
    y.score = 60;
    v.out.events.length = 0;
    settle(v, y);
    expect(rows(v, EventKind.KeeperBeaten).length).toBe(1);
    expect(rows(v, EventKind.FriendPaid)).toEqual([]);
    for (const c of PRICE) expect(holderOf(v, prov(v, c)), c).toBe(SRD);
    expect(stateOf(v, union(v, 'italy')).friend).toBe(0);
  });

  it('and with its price paid takes its hand off the states of that people: the Pope that it put back is free, and Sardinia has him alone against it (R555)', () => {
    const [FRA, SRD, PAP, TUS, SAX, BEL] = ['FRA', 'SRD', 'PAP', 'TUS', 'SAX', 'BEL'].map(id) as [number, number, number, number, number, number];
    /** The world after a war that the two won, by which Sardinia has Lombardy (`land`) or money alone; the Pope, a state of the Germans and one of neither people are France's vassals, Tuscany is Sardinia's. `had`: France has Savoy and Nice already. */
    const after = (land: boolean, had = false): World => {
      const w = world();
      pact(w);
      for (const s of [PAP, SAX, BEL]) expect(makePuppet(w, FRA, s, 60)).toBe(true);
      expect(makePuppet(w, SRD, TUS, 60)).toBe(true);
      const x = war(w, 'SRD', 'HAB');
      if (land) hold(w, SRD, LOMBARDY);
      const price = new Set(PRICE.map((c) => prov(w, c)));
      if (had) for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.owner[c] === SRD && price.has(w.cells.province[c]!)) w.setOwner(c, FRA);
      x.score = 60;
      w.out.events.length = 0;
      settle(w, x);
      expect(holderOf(w, prov(w, 'ITA-5450')) === SRD).toBe(land);
      expect(rows(w, EventKind.FriendPaid).length).toBe(land && !had ? 1 : 0);
      return w;
    };
    const lords = (w: World): number[] => [PAP, TUS, SAX, BEL].map((s) => w.nations.cols.overlord[s]!);
    const w = after(true);
    // Not the lead's own, nor whom it has elsewhere.
    expect(lords(w)).toEqual([0, SRD, FRA, FRA]);
    expect(rows(w, EventKind.PuppetReleased).map((r) => r.slice(2, 4))).toEqual([[PAP, FRA]]);
    expect(keepersOf(w, union(w, 'italy'), PAP)).toEqual([]);
    expect(defenderOf(w, SRD, PAP)).toBe(PAP);
    expect(callSides(w, SRD, PAP)[1]).toEqual([PAP]);
    // Nothing paid, as Sardinia has no land by it or none of what France asks for: he is France's still, and a war on him one with France.
    for (const v of [after(false), after(true, true)]) {
      expect(lords(v)).toEqual([FRA, SRD, FRA, FRA]);
      expect(rows(v, EventKind.PuppetReleased)).toEqual([]);
      expect(keepersOf(v, union(v, 'italy'), PAP)).toEqual([FRA]);
      expect(callSides(v, SRD, PAP)[1]).toContain(FRA);
    }
  });
});

describe('the states', () => {
  /** The months of the first `n` in which each state of the union joined, the lead's neighbours at peace; -1: it did not. */
  const joined = (w: World, key: string, n: number): Map<string, number> => {
    const u = union(w, key);
    const out = new Map(u.states.filter((s) => w.nations.cols.living[s] === 1).map((s) => [tag1848(s), -1]));
    for (let m = 1; m <= n; m++) {
      months(w, m, m + 1);
      for (const [t, at] of out) if (at < 0 && w.nations.cols.living[id(t)] !== 1) out.set(t, m);
    }
    return out;
  };

  it('stay apart while Austria keeps them so, however long', () => {
    const w = world();
    expect([...joined(w, 'italy', 120).values()].every((m) => m < 0)).toBe(true);
    expect([...joined(w, 'germany', 120).values()].every((m) => m < 0)).toBe(true);
  });

  it('join the one that leads them, once it is beaten: the small ones soon, one as large as the lead never, and whole, with its armies and its cores', () => {
    const w = world();
    const [SRD, TUS, NAP] = ['SRD', 'TUS', 'NAP'].map(id) as [number, number, number];
    open(w, 'italy');
    const { owned } = w.landCounts();
    const men = (n: number): number => {
      let k = 0;
      w.formations.forEach((f) => (k += w.formations.cols.nation[f] === n ? 1 : 0));
      return k;
    };
    const [mine, theirs, land, tuscan] = [men(SRD), men(TUS), owned[SRD]!, owned[TUS]!];
    expect(owned[NAP]!).toBeGreaterThan(owned[SRD]!);
    const florence = prov(w, 'ITA-5381');
    expect(holderOf(w, florence)).toBe(TUS);
    w.united[0]!.beaten = [id('HAB')];
    const u = union(w, 'italy');
    // Tuscany alone: what it brings.
    for (let m = 1; w.nations.cols.living[TUS] === 1 && m < 200; m++) {
      const before = u.states.filter((s) => w.nations.cols.living[s] === 1).length;
      w.out.events.length = 0;
      months(w, m, m + 1);
      if (w.nations.cols.living[TUS] === 1) continue;
      expect(rows(w, EventKind.NationAnnexed).filter((r) => r[2] === TUS)).toEqual([[w.tick, EventKind.NationAnnexed, TUS, SRD, 1, NaN]]);
      expect(before).toBeGreaterThan(u.states.filter((s) => w.nations.cols.living[s] === 1).length);
    }
    expect(w.nations.cols.living[TUS]).toBe(0);
    expect(holderOf(w, florence)).toBe(SRD);
    expect(w.provinces.core[florence]).toBe(SRD);
    expect(w.landCounts().owned[SRD]!).toBeGreaterThanOrEqual(land + tuscan);
    expect(men(SRD)).toBeGreaterThanOrEqual(mine + theirs);
    expect(w.nations.cols.living[NAP]).toBe(1);
  });

  it('the larger the later, and none of half the lead\'s land in Italy and Germany: the small German states are in within a year on the whole, and Moldavia, more than half of Wallachia, in some years', () => {
    const w = standing(world(), 1);
    const chance = (key: string, t: string): number => pull(w, union(w, key), id(t));
    expect([chance('italy', 'MOD'), chance('germany', 'NAS')]).toEqual([0, 0]);
    open(w, 'italy');
    const { owned } = w.landCounts();
    // Twice as soon as the Germans: Tuscany and the duchies were Sardinia's eight months after Villafranca (1859).
    expect(chance('italy', 'MOD')).toBeGreaterThan(0.16);
    expect(chance('italy', 'TUS')).toBeCloseTo(0.2 * (1 - (2 * owned[id('TUS')]!) / owned[id('SRD')]!), 9);
    expect(chance('italy', 'TUS')).toBeLessThan(0.1);
    expect([chance('italy', 'PAP'), chance('italy', 'NAP')]).toEqual([0, 0]);
    open(standing(w, 0), 'germany');
    expect(chance('germany', 'NAS')).toBeGreaterThan(chance('germany', 'BAV'));
    expect(chance('germany', 'BAV')).toBeGreaterThan(0.03);
    // The two principalities are equals: one prince was chosen by both (1859).
    open(w, 'romania');
    const [moldavia, wallachia] = [owned[id('MLV')]!, owned[id('WLC')]!];
    expect(moldavia).toBeGreaterThan(wallachia / 2);
    expect(chance('romania', 'MLV')).toBeCloseTo(0.15 * (1 - moldavia / wallachia), 9);
    expect(chance('romania', 'MLV')).toBeGreaterThan(0.03);
    const principality = [1, 2, 3, 4].map((seed) => {
      const v = world(seed);
      open(v, 'romania');
      return joined(v, 'romania', 120).get('MLV')!;
    });
    expect(Math.min(...principality)).toBeGreaterThan(0);

    const small = [1, 2, 3, 4].flatMap((seed) => {
      const v = world(seed);
      open(v, 'germany');
      const at = joined(v, 'germany', 90);
      return ['NAS', 'OLD', 'BRK', 'THU', 'ANH', 'LIP', 'WAL', 'HEK'].map((t) => (at.get(t)! < 0 ? 90 : at.get(t)!));
    });
    const mean = small.reduce((a, b) => a + b, 0) / small.length;
    expect(mean).toBeGreaterThan(6);
    expect(mean).toBeLessThan(15);
    expect(small.filter((m) => m >= 60).length).toBe(0);
  });

  it('none joins at war, a guarded one, the player\'s own, nor a lead at war or beaten', () => {
    const [SRD, HAB, TUS, MOD, PMA, ESP, FRA] = ['SRD', 'HAB', 'TUS', 'MOD', 'PMA', 'ESP', 'FRA'].map(id) as [number, number, number, number, number, number, number];
    const w = world();
    open(w, 'italy');
    w.settings.player = TUS;
    w.playerAi &= ~AiLayer.diplomacy;
    w.alliances.guarantees.push({ guarantor: FRA, target: MOD });
    declareWar(w, ESP, PMA);
    const at = joined(w, 'italy', 60);
    expect([at.get('TUS'), at.get('MOD'), at.get('PMA')]).toEqual([-1, -1, -1]);
    const free = world();
    open(free, 'italy');
    const come = joined(free, 'italy', 60);
    for (const t of ['MOD', 'PMA']) expect(come.get(t), t).toBeGreaterThan(0);
    for (const stop of [(v: World) => void declareWar(v, ESP, SRD), (v: World) => void v.wars.losses.push({ n: SRD, of: 1e5, km2: 1e4, untilTick: 1e9 })]) {
      const v = world();
      open(v, 'italy');
      stop(v);
      expect([...joined(v, 'italy', 60).values()].every((m) => m < 0)).toBe(true);
    }
    expect(HAB).toBeGreaterThan(0);
  });

  it('the lead goes to no war with one that will come of itself, but with one of half its land or more, a guarded one, or the player\'s', () => {
    const [SRD, PRE, TUS, NAP, BAV, FRA] = ['SRD', 'PRE', 'TUS', 'NAP', 'BAV', 'FRA'].map(id) as [number, number, number, number, number, number];
    const w = standing(world(), 0);
    pact(w);
    // Before, it has nothing to go to war with Saxony for (ROADMAP R530).
    expect(fairGame(w, PRE, id('SAX'))).toBe(false);
    open(w, 'germany');
    expect(union(w, 'germany').states.filter((s) => w.nations.cols.living[s] === 1 && fairGame(w, PRE, s))).toEqual([]);
    expect(hasCause(w, PRE, BAV)).toBe(true);
    expect(warTarget(w, PRE, [BAV, id('SAX')], 1e6, () => 1, 0, 0.3)).toBe(0);
    // Those that stand apart in a game have to be beaten (R555).
    expect(union(standing(w, 1), 'germany').states.filter((s) => w.nations.cols.living[s] === 1 && fairGame(w, PRE, s)).map(tag1848).sort()).toEqual(['BAV', 'HAN', 'SAX']);
    standing(w, 0);
    // Whom another power guards, and whom the player leads, will not come of themselves.
    w.alliances.guarantees.push({ guarantor: FRA, target: BAV });
    expect([fairGame(w, PRE, BAV), warTarget(w, PRE, [BAV], 1e6, () => 1, 0, 0.3)]).toEqual([true, BAV]);
    w.settings.player = id('SAX');
    w.playerAi &= ~AiLayer.diplomacy;
    expect(fairGame(w, PRE, id('SAX'))).toBe(true);
    // It is nothing to France.
    expect(fairGame(w, FRA, id('NAS'))).toBe(false);
    const v = standing(world(), 1);
    open(v, 'italy');
    expect([fairGame(v, SRD, TUS), fairGame(v, SRD, NAP)]).toEqual([false, true]);
  });

  it('beaten by the one that leads them with its capital taken is annexed, however large; by anybody else, or with the way not open, it is not', () => {
    const [SRD, NAP, FRA] = ['SRD', 'NAP', 'FRA'].map(id) as [number, number, number];
    const all = (w: World): string[] => [...union(w, 'italy').land].filter((p) => holderOf(w, p) === NAP).map(String);
    const end = (lead: number, way: boolean, capital: boolean, score: number): string | null => {
      const w = world();
      if (way) open(w, 'italy');
      expect(all(w).length).toBeGreaterThan(15);
      const x = declareWar(w, lead, NAP)!;
      const seat = navOf(w).graph.nodeOf[capitalCell(w, NAP)]!;
      for (let c = 0; c < w.cells.province.length; c++) if (w.cells.owner[c] === NAP && (capital || w.cells.province[c] !== seat)) w.setController(c, lead);
      if (lead === SRD) expect(forItsLife(w, x, 1)).toBe(way && !capital);
      return termsOf(w, [lead], [NAP], score).end;
    };
    expect(end(SRD, true, true, 60)).toBe('annexed');
    expect(end(SRD, true, true, 40)).toBeNull();
    expect(end(SRD, true, false, 60)).toBeNull();
    expect(end(SRD, false, true, 100)).toBeNull();
    expect(end(FRA, true, true, 100)).toBeNull();
  });

  it('the way open, the lead may go to war for its people\'s land with one that is in a war already', () => {
    const w = world();
    const [SRD, NAP, ESP, FRA] = ['SRD', 'NAP', 'ESP', 'FRA'].map(id) as [number, number, number, number];
    declareWar(w, ESP, NAP);
    expect([fairGame(w, SRD, NAP), fairGame(w, FRA, NAP)]).toEqual([false, false]);
    open(w, 'italy');
    expect([fairGame(w, SRD, NAP), fairGame(w, FRA, NAP)]).toEqual([true, false]);
  });
});

describe('the name', () => {
  it('is the lead\'s from its share of its people\'s land on, with the flag, for good; its people\'s nation of 1848 does not come back', () => {
    const w = world();
    const [SRD, NAP, ITR] = ['SRD', 'NAP', 'ITR'].map(id) as [number, number, number];
    const u = union(w, 'italy');
    expect(shareOf(w, u)).toBeCloseTo(0.21, 1);
    open(w, 'italy');
    /** Sardinia has all Italy but what Naples has, and then that. */
    const give = (to: number, from: (n: number) => boolean): void => {
      const land = new Set(u.land);
      for (let c = 0; c < w.cells.province.length; c++) if (land.has(w.cells.province[c]!) && w.cells.owner[c] !== 0 && from(w.cells.owner[c]!)) w.setOwner(c, to);
    };
    give(SRD, (n) => n !== NAP);
    w.nations.cols.aiOff.fill(0);
    declareWar(w, id('ESP'), SRD); // no state joins meanwhile
    expect(shareOf(w, u)).toBeLessThan(u.share);
    months(w, 1, 2);
    expect(w.identities.get(SRD)).toBeUndefined();
    give(SRD, (n) => n === NAP);
    expect(shareOf(w, u)).toBeCloseTo(1, 2);
    expect(w.nations.cols.revivalsLeft[ITR]!).toBeGreaterThan(0);
    const [names0, flags0] = [w.namesVersion, w.flagsVersion];
    w.out.events.length = 0;
    months(w, 2, 3);
    expect(w.identities.get(SRD)).toBe('KIT');
    expect([w.namesVersion, w.flagsVersion]).toEqual([names0 + 1, flags0 + 1]);
    expect(rows(w, EventKind.UnionNamed)).toEqual([[w.tick, EventKind.UnionNamed, SRD, 0, 1, NaN]]);
    expect(w.nations.cols.revivalsLeft[ITR]).toBe(0);
    // The checker of the risings knows it for the name of who leads that union, and of nobody else (ROADMAP R530).
    expect(nameBreaks(w)).toEqual([]);
    w.identities.set(NAP, 'KIT');
    w.identities.set(id('PRE'), 'KIT');
    expect(nameBreaks(w)).toEqual(['name: NAP bears KIT', 'name: PRE bears KIT']);
    for (const n of [NAP, id('PRE')]) w.identities.delete(n);
    // Its land lost again, it keeps it, and it is told once.
    give(NAP, () => true);
    months(w, 3, 6);
    expect(w.identities.get(SRD)).toBe('KIT');
    expect(rows(w, EventKind.UnionNamed)).toHaveLength(1);
  });
});

describe('on the page', () => {
  it('a nation\'s figures say how far its people\'s union has come, who keeps it apart and who stands by it; and with whom a war of the player\'s would be', () => {
    const sim = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    const w = standing(sim.world, 1);
    const server = new SimServer(() => {}) as unknown as { sim: Sim; buildStats: (world: World, withDead: boolean) => { nations: NationStat[] } };
    server.sim = sim;
    const of = (t: string): NationStat => server.buildStats(w, false).nations.find((n) => n.id === id(t))!;
    const [SRD, HAB, FRA, OTT] = ['SRD', 'HAB', 'FRA', 'OTT'].map(id) as [number, number, number, number];
    expect(of('SRD').union).toEqual({ key: 'italy', lead: SRD, keepers: [HAB], share: shareOf(w, union(w, 'italy')), goal: 0.65, as: 'nation.KIT' });
    expect(of('TUS').union).toEqual({ key: 'italy', lead: SRD, keepers: [HAB] });
    expect(of('MLV').union).toMatchObject({ key: 'romania', keepers: [id('RUE'), OTT].sort((a, b) => a - b) });
    expect([of('FRA').union, of('TUS').guard]).toEqual([undefined, undefined]);
    w.settings.player = SRD;
    expect([of('TUS').guard, of('NAP').guard, of('SRB').guard]).toEqual([HAB, undefined, undefined]);
    pact(w);
    expect(of('SRD').union!.friend).toEqual({ nation: FRA, against: HAB, until: '1852-12-31' });
    open(w, 'italy');
    expect(of('SRD').union).toMatchObject({ keepers: [], comes: ['PMA', 'MOD', 'TUS'].map(id), beat: ['PAP', 'NAP'].map(id) });
    expect([of('TUS').union, of('NAP').union]).toEqual([{ key: 'italy', lead: SRD, keepers: [], comes: [id('TUS')] }, { key: 'italy', lead: SRD, keepers: [], beat: [id('NAP')] }]);
    // Named, with states left: no goal any more; with none left, nothing to say.
    w.identities.set(SRD, 'KIT');
    expect(of('SRD').union).toEqual({ key: 'italy', lead: SRD, keepers: [], comes: ['PMA', 'MOD', 'TUS'].map(id), beat: ['PAP', 'NAP'].map(id), share: shareOf(w, union(w, 'italy')) });
    for (const s of union(w, 'italy').states) if (w.nations.cols.living[s] === 1) annexNation(w, SRD, s, 1);
    expect(of('SRD').union).toBeUndefined();
  });
});

describe('the checker of the unions', () => {
  /** What the checker says of the hour in which `act` runs, on the world as `before` left it at a month's first hour; '' for none. */
  const says = (before: (w: World) => void, act: (w: World) => void): string => {
    const w = world();
    month(w, 36);
    for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
    before(w);
    const book = new UnionBook(tag1848);
    w.out.events.length = 0;
    book.open(w);
    act(w);
    (w as { tick: number }).tick++;
    return book.check(w, w.out.events).map((l) => l.split(':')[0]).join();
  };
  const nothing = (): void => undefined;
  const month1 = (w: World): void => unionSystem(w);
  const offer = (w: World, friend = 1): void => {
    w.united = w.unions!.list.map((u) => ({ beaten: [], friend: u.key === 'italy' ? friend : 0, until: w.tick + 2 * 8760 }));
  };
  const joins = (state: string, lead: string, u = 1) => (w: World): void => void annexNation(w, id(lead), id(state), u);

  it('lets pass what the rules do', () => {
    expect(says(nothing, month1)).toBe('');
    expect(says((w) => open(w, 'italy'), joins('TUS', 'SRD'))).toBe('');
    // Joined whole, and a part of it up in arms against the lead in the same hour (ROADMAP R555).
    expect(says((w) => open(w, 'italy'), (w) => {
      const p = besideSeat(w, 'TUS');
      joins('TUS', 'SRD')(w);
      spawnRebels(w, [p], id('SRD'));
    })).toBe('');
    // A friend comes, the war is won, the friend is paid.
    expect(says(offer, (w) => void war(w, 'SRD', 'HAB'))).toBe('');
    expect(
      says(
        (w) => {
          offer(w);
          war(w, 'SRD', 'HAB').score = 60;
          hold(w, id('SRD'), LOMBARDY);
        },
        (w) => settle(w, w.wars.list[0]!),
      ),
    ).toBe('');
  });

  it('and nothing else: who joins, who comes, who was beaten, what is paid, who has the name', () => {
    // Joined with the way not open; another's state; as large as the lead; guarded; in a war; not at a month's first hour; the player's own.
    // (Austria guards Tuscany still, until it is beaten: that is said too.)
    expect(says(nothing, joins('TUS', 'SRD'))).toBe('closed,joins');
    expect(says((w) => open(w, 'italy'), joins('BAV', 'SRD'))).toBe('joins,joins');
    expect(says((w) => open(w, 'italy'), joins('NAP', 'SRD'))).toBe('joins');
    expect(says((w) => (open(w, 'italy'), w.alliances.guarantees.push({ guarantor: id('FRA'), target: id('TUS') })), joins('TUS', 'SRD'))).toBe('joins');
    expect(says((w) => (open(w, 'italy'), makePuppet(w, id('FRA'), id('PAP'), 50)), joins('PAP', 'SRD'))).toBe('joins');
    expect(says((w) => (open(w, 'italy'), war(w, 'ESP', 'TUS')), joins('TUS', 'SRD'))).toBe('joins');
    expect(says((w) => (open(w, 'italy'), ((w as { tick: number }).tick += 24)), joins('TUS', 'SRD'))).toContain('joins');
    expect(says((w) => (open(w, 'italy'), (w.settings.player = id('TUS')), (w.playerAi &= ~AiLayer.diplomacy)), joins('TUS', 'SRD'))).toBe('joins');

    // With a part of its land gone elsewhere in that hour, to who did not rise from the lead (Milan's rising is another's).
    const elsewhere = (to: string, from = '') => (w: World): void => {
      const p = besideSeat(w, 'TUS');
      joins('TUS', 'SRD')(w);
      for (let c = 0; c < w.cells.province.length; c++) if (w.cells.province[c] === p && w.cells.owner[c] === id('SRD')) w.setOwner(c, id(to));
      if (from) w.out.emit(w.tick, EventKind.RevoltSpawned, id(to), id(from), NaN, NaN);
    };
    expect(says((w) => open(w, 'italy'), elsewhere('FRA'))).toBe('joins');
    expect(says((w) => open(w, 'italy'), elsewhere('LOM', 'HAB'))).toBe('joins');
    expect(says((w) => open(w, 'italy'), elsewhere('LOM', 'SRD'))).toBe('');

    // A friend that nobody told of; one that offers in a war; one that comes with no offer.
    expect(says(nothing, (w) => offer(w))).toBe('offer');
    expect(
      says((w) => void war(w, 'FRA', 'ESP'), (w) => {
        offer(w);
        w.out.emit(w.tick, EventKind.FriendStands, id('FRA'), id('SRD'), id('HAB'), NaN);
      }),
    ).toBe('offer');
    expect(says(nothing, (w) => (offer(w), void war(w, 'SRD', 'HAB'), (w.united = [])))).toContain('comes');

    // A keeper beaten by nobody, or by a peace its lead had no part in; one that guards its states still.
    const beat = (w: World, told: boolean): void => {
      w.united = [{ beaten: [id('HAB')], friend: 0, until: 0 }];
      if (told) w.out.emit(w.tick, EventKind.KeeperBeaten, id('HAB'), id('SRD'), 1, NaN);
    };
    expect(says(nothing, (w) => beat(w, false))).toBe('keeper,keeper,' + Array(2).fill('keeper').join() + ',keeper');
    expect(says((w) => void (war(w, 'FRA', 'HAB').score = 60), (w) => (settle(w, w.wars.list[0]!), beat(w, true)))).toContain('keeper');

    // Land paid that the file does not name, or for no war won together.
    const pays = (codes: readonly string[]) => (w: World): void => {
      const of = new Set(codes.map((c) => prov(w, c)));
      for (let c = 0; c < w.cells.province.length; c++) if (of.has(w.cells.province[c]!) && w.cells.owner[c] === id('SRD')) w.setOwner(c, id('FRA'));
      w.out.emit(w.tick, EventKind.FriendPaid, id('FRA'), id('SRD'), 1, NaN);
    };
    expect(says((w) => void war(w, 'ESP', 'PTG'), pays(PRICE))).toMatch(/^price,price/);
    expect(says((w) => void war(w, 'ESP', 'PTG'), pays([...PRICE, 'ITA-5442']))).toMatch(/^price,price,price/);
    // A friend that has had its price, with one of that people's states its vassal still.
    const won = (w: World): void => {
      offer(w);
      war(w, 'SRD', 'HAB').score = 60;
      hold(w, id('SRD'), LOMBARDY);
    };
    expect(says((w) => (won(w), makePuppet(w, id('FRA'), id('PAP'), 60)), (w) => settle(w, w.wars.list[0]!))).toBe('');
    expect(says(won, (w) => (settle(w, w.wars.list[0]!), makePuppet(w, id('FRA'), id('PAP'), 60)))).toBe('price');

    // The name with a fifth of the land; not told; lost again; beside the people's own nation.
    const name = (w: World): void => {
      w.identities.set(id('SRD'), 'KIT');
      w.out.emit(w.tick, EventKind.UnionNamed, id('SRD'), 0, 1, NaN);
    };
    expect(says(nothing, name)).toBe('closed,name');
    expect(says((w) => open(w, 'italy'), name)).toBe('name');
    expect(says((w) => (open(w, 'italy'), name(w)), (w) => void w.identities.delete(id('SRD')))).toBe('name');
    expect(says((w) => (open(w, 'italy'), name(w)), (w) => void (w.nations.cols.living[id('ITR')] = 1))).toBe('name');
  });
});

it('the file of the unions stands on the scenario\'s own nations and land', () => {
  expect(SCENARIO_1848.unions!.map((u) => u.id)).toEqual(['italy', 'germany', 'romania']);
  const w = world();
  // Each people's land is that of its lead and its states and of those it wants it from, and no other's.
  const holders = (key: string): string[] => [...new Set(union(w, key).land.map((p) => holderOf(w, p)))].filter((n) => n > 0).map(tag1848).sort();
  expect(holders('italy')).toEqual(['HAB', 'MOD', 'NAP', 'PAP', 'PMA', 'SRD', 'TUS']);
  expect(holders('romania')).toEqual(['MLV', 'WLC']);
  expect(holders('germany').filter((t) => !names(union(w, 'germany').states).includes(t))).toEqual(['DEN', 'PRE']);
});
