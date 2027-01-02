import { describe, expect, it } from 'vitest';
import { awaited, leavingOf, rests, shipsAt, wouldStand } from '../../src/sim/ai/backToShips';
import { invasionAi } from '../../src/sim/ai/invasion';
import { navalAi } from '../../src/sim/ai/naval';
import { TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { LANDING_ORG, landingOf, mayLie, transportRoom, tryLanding } from '../../src/sim/systems/amphibious';
import { capitalCell } from '../../src/sim/systems/capitals';
import { equipFormation } from '../../src/sim/systems/elements';
import { marchHoursLeft, orderMove } from '../../src/sim/systems/movement';
import { sailHoursLeft } from '../../src/sim/systems/sail';
import { seaControlOf } from '../../src/sim/systems/seaControl';
import { navOf, PlayerOrderKind, portSeaOf, seaOf, type World } from '../../src/sim/world';
import { apart, atWar, cellAt, going, plan, stand, W, type Place } from '../helpers/generals1805';
import { id1805 as id } from '../helpers/risingInvariants';

// ROADMAP R572: an army over the sea that is outmatched goes back to its ships and is fetched home. Moore's went from Sahagún to Corunna in the last days of 1808, before three times as many, and was in
// England at the end of January; in twenty games Britain's stood three cells from the enemy, had no way home, and won 32 of 257 battles.

const [ENG, FRA, ESP] = ['ENG', 'FRA', 'ESP'].map(id) as [number, number, number];
const ASTORGA: Place = [-6.05, 42.45];
const VALLADOLID: Place = [-4.7, 41.65];
const CORUNNA: Place = [-8.4, 43.35];
const PLYMOUTH: Place = [-4.15, 50.4];
const YORK: Place = [-1.1, 53.95];
const CARLOW: Place = [-6.9, 52.8];
const CHERBOURG: Place = [-1.6, 49.65];
const CARHAIX: Place = [-3.6, 48.25];
const LANDERNEAU: Place = [-4.25, 48.45];
const NANTES: Place = [-1.55, 47.2];
const GIBRALTAR: Place = [-5.35, 36.15];
const MALAGA: Place = [-4.4, 36.8];
const CADIZ: Place = [-6.3, 36.5];
const BARCELONA: Place = [2.15, 41.4];
const OVIEDO: Place = [-5.85, 43.3];
const BURGOS: Place = [-3.65, 42.35];
const RIBADEO: Place = [-7.05, 43.5];
const LISBON: Place = [-9.15, 38.7];

/** The port nearest a place that ships can come to. */
function portBy(w: World, at: Place): number {
  const water = portSeaOf(w);
  return w.ports.reduce((best, p, i) => (water[i]! >= 0 && (best < 0 || apart(p.cell, cellAt(at)) < apart(w.ports[best]!.cell, cellAt(at))) ? i : best), -1);
}
/** `count` fleets of a kind on a port's water. */
function ships(w: World, n: number, kind: string, count: number, port: number): number[] {
  const t = TEMPLATES_1805.findIndex((q) => q.id === kind);
  const c = portSeaOf(w)[port]!;
  return Array.from({ length: count }, () => {
    const f = w.formations.create();
    const k = w.formations.cols;
    [k.nation[f], k.template[f], k.x[f], k.y[f], k.supply[f], k.org[f]] = [n, t, (c % W) + 0.5, Math.floor(c / W) + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
}
/** Spain and Britain against France: eight British divisions at Astorga, `french` at Valladolid, Britain's ships at Plymouth. */
function campaign(french: number): { sim: ReturnType<typeof atWar>['sim']; w: World; army: number[]; home: number; fleet: number[]; carriers: number[] } {
  const { sim, w } = atWar([FRA], [ENG, ESP]);
  const army = stand(w, ENG, 8, ASTORGA);
  if (french > 0) stand(w, FRA, french, VALLADOLID);
  const at = portBy(w, PLYMOUTH);
  return { sim, w, army, home: navOf(w).grid.component[capitalCell(w, ENG)]!, fleet: ships(w, ENG, 'line_squadron', 4, at), carriers: ships(w, ENG, 'troopship_group', 5, at) };
}
const placeOf = (w: World, k: number): number => Math.floor(w.formations.cols.y[k]!) * W + Math.floor(w.formations.cols.x[k]!);

describe('an army over the sea goes back to its ships (ROADMAP R572)', () => {
  it('leaves where it is outmatched, for the nearest port its ships can come to, and stays where it is a match', () => {
    const { w, army } = campaign(24);
    const [l, ...more] = leavingOf(w, ENG);
    expect(more).toEqual([]);
    expect([...l!.ids].sort((a, b) => a - b)).toEqual([...army].sort((a, b) => a - b));
    const port = w.ports[l!.port]!.cell;
    expect(apart(port, cellAt(CORUNNA))).toBeLessThan(12);
    // Nearer to it than to the enemy, and a friend's.
    expect(apart(port, cellAt(ASTORGA))).toBeLessThan(apart(port, cellAt(VALLADOLID)));
    expect([w.cells.controller[port], mayLie(w, ENG, ESP), mayLie(w, ENG, FRA)]).toEqual([ESP, true, false]);
    expect(leavingOf(campaign(4).w, ENG)).toEqual([]);
    // Spain's own army is at home: it has no ships to go to.
    stand(w, ESP, 4, ASTORGA);
    expect(leavingOf(w, ESP)).toEqual([]);
    // And with enough of its friends there the two are a match.
    expect(leavingOf(w, ENG).length).toBe(1);
    stand(w, ESP, 22, ASTORGA);
    expect(leavingOf(w, ENG)).toEqual([]);
  }, 60_000);

  it('no port that the enemy is nearer to, or holds the sea before, is one to go to', () => {
    const { w } = campaign(24);
    const land = navOf(w).grid.component[cellAt(ASTORGA)]!;
    const at = (from: Place, foe: Place): number => shipsAt(w, ENG, (cellAt(from) % W) + 0.5, Math.floor(cellAt(from) / W) + 0.5, (cellAt(foe) % W) + 0.5, Math.floor(cellAt(foe) / W) + 0.5, land);
    const there = at(ASTORGA, VALLADOLID);
    expect(there).toBeGreaterThanOrEqual(0);
    // With the enemy far off every port is nearer to it than to him, and it is the nearest all the same.
    expect(at(ASTORGA, BARCELONA)).toBe(there);
    // While a fleet of his holds the sea before it, it is another.
    const zone = seaOf(w).zoneOf[portSeaOf(w)[there]!]!;
    seaControlOf(w).holder[zone] = FRA;
    expect(at(ASTORGA, BARCELONA)).not.toBe(there);
    seaControlOf(w).holder[zone] = ENG;
    expect(at(ASTORGA, BARCELONA)).toBe(there);
    seaControlOf(w).holder[zone] = 0;
    // With the enemy at Corunna it is another, farther one.
    const other = at(ASTORGA, CORUNNA);
    expect(other).not.toBe(there);
    if (other >= 0) expect(apart(w.ports[other]!.cell, cellAt(ASTORGA))).toBeLessThan(apart(w.ports[other]!.cell, cellAt(CORUNNA)));
    // In a time without rules for landings a friend's port is none (1938).
    const rules = w.warfare!.landings;
    delete (w.warfare as { landings?: unknown }).landings;
    expect([mayLie(w, ENG, ESP), mayLie(w, ENG, ENG), leavingOf(w, ENG).length]).toEqual([false, true, 0]);
    // Nor does an army leave for one of its own then.
    w.setController(w.ports[there]!.cell, ENG);
    expect(leavingOf(w, ENG)).toEqual([]);
    (w.warfare as { landings?: unknown }).landings = rules;
    expect(leavingOf(w, ENG).map((l) => l.port)).toEqual([there]);
  }, 60_000);

  it('the order that a landing costs is no reason to leave, that of a beaten army is', () => {
    const { w, army } = campaign(8);
    const { org, nation } = w.formations.cols;
    const french = w.formations.ids().filter((k) => nation[k] === FRA);
    const leaves = (ours: number, theirs: number): boolean => {
      for (const k of army) org[k] = ours;
      for (const k of french) org[k] = theirs;
      return leavingOf(w, ENG).length > 0;
    };
    // Eight British divisions before eight French: fresh, just put ashore, beaten.
    expect([1, LANDING_ORG, 0.3].map((o) => leaves(o, 1))).toEqual([false, false, true]);
    // Nine are too many for them, those just put ashore too; not when they are beaten.
    french.push(...stand(w, FRA, 1, VALLADOLID));
    expect([1, LANDING_ORG, 0.2].map((o) => leaves(1, o))).toEqual([true, true, false]);
  }, 60_000);

  /** `count` divisions of Britain's go aboard one group of transports each two at Plymouth for a place. */
  const aboard = (w: World, count: number, to: Place): { men: number[]; fleets: number[] } => {
    const fleets = ships(w, ENG, 'troopship_group', Math.ceil(count / 2), portBy(w, PLYMOUTH));
    const men = stand(w, ENG, count, PLYMOUTH);
    const c = cellAt(to);
    men.forEach((k, i) => expect(tryLanding(w, k, (c % W) + 0.5, Math.floor(c / W) + 0.5, fleets[Math.floor(i / 2)]!)).toBe(0));
    return { men, fleets };
  };

  it('who is at sea for there counts as there three days before he lands', () => {
    for (const [to, comes] of [[CORUNNA, true], [LISBON, false]] as const) {
      const { sim, w } = campaign(12);
      expect(leavingOf(w, ENG).length).toBe(1);
      const { fleets } = aboard(w, 6, to);
      const left = (): number => Math.max(...fleets.map((k) => sailHoursLeft(w, k)));
      expect(left()).toBeGreaterThan(72 + 24);
      expect(leavingOf(w, ENG).length).toBe(1);
      while (left() > 72) sim.step(1);
      expect(leavingOf(w, ENG).length, String(to)).toBe(comes ? 0 : 1);
    }
  }, 60_000);

  it('it marches to the port, its transports come for it, and it is home with nearly all its men', () => {
    const { sim, w, army, home } = campaign(24);
    const f = w.formations.cols;
    const men = (): number => army.reduce((k, a) => k + (w.formations.has(a) && f.nation[a] === ENG ? f.strength[a]! : 0), 0);
    const before = men();
    w.settings.aiEnabled = true;
    const at = (): number => army.filter((a) => w.formations.has(a) && !w.embarked.has(a) && navOf(w).grid.component[placeOf(w, a)] === home).length;
    let day = 0;
    for (; day < 60 && at() < army.length; day++) sim.step(24);
    expect(at(), `day ${day}`).toBe(army.length);
    expect(men()).toBeGreaterThan(0.9 * before);
    // And no other goes for three months.
    expect(rests(w, ENG)).toBe(true);
    expect(rests(w, ESP)).toBe(false);
    w.tick += 90 * 24;
    expect(rests(w, ENG)).toBe(false);
  }, 120_000);

  it('as many ships come as its men fill, and they wait for who is on the way to them, but not with the enemy near', () => {
    const { w, army } = campaign(24);
    const f = w.formations.cols;
    const at = portBy(w, PLYMOUTH);
    const groups = [...w.formations.ids().filter((k) => transportRoom(w, k) > 0), ...ships(w, ENG, 'troopship_group', 9, at)];
    w.settings.aiEnabled = true;
    const day = (): void => {
      w.tick += 24;
      invasionAi(w);
    };
    const men = army.reduce((k, a) => k + f.strength[a]!, 0);
    const room = (l: number[]): number => l.reduce((k, g) => k + transportRoom(w, g), 0);
    day();
    const sent = groups.filter((g) => f.moving[g] === 1);
    expect(room(sent)).toBeGreaterThanOrEqual(men);
    expect(room(sent.slice(1))).toBeLessThan(men);
    // The day after no more sail: those on their way are counted.
    day();
    expect(groups.filter((g) => f.moving[g] === 1)).toEqual(sent);
    // In the plain by Cádiz: one group is there and one division of the eight, the others are two or three days off, over four cells, no one army with it any more.
    const port = portBy(w, CADIZ);
    const [cell, sea] = [w.ports[port]!.cell, portSeaOf(w)[port]!];
    const off = cell + 1 - 4 * W;
    const put = (k: number, c: number): void => void ([f.x[k], f.y[k], f.moving[k]] = [(c % W) + 0.5, Math.floor(c / W) + 0.5, 0]);
    put(sent[0]!, sea);
    const [first, second] = [army.slice(0, 1), army.slice(1)];
    for (const k of first) put(k, cell);
    for (const k of second) {
      put(k, off);
      expect(orderMove(w, k, (cell % W) + 0.5, Math.floor(cell / W) + 0.5)).toBe(true);
    }
    for (const k of w.formations.ids()) if (f.nation[k] === FRA) put(k, cell + 9 - 9 * W);
    expect(leavingOf(w, ENG).map((l) => [l.port, l.ids.length]).sort((a, b) => a[1]! - b[1]!)).toEqual([[port, 1], [port, 7]]);
    for (const k of second) expect(marchHoursLeft(w, k)).toBeLessThan(72);
    day();
    expect(first.filter((k) => w.embarked.has(k))).toEqual([]);
    for (const k of w.formations.ids()) if (f.nation[k] === FRA) put(k, cell + 3 - 4 * W);
    expect(leavingOf(w, ENG).length).toBe(2);
    day();
    expect(first.filter((k) => w.embarked.has(k))).toEqual(first);
  }, 60_000);

  it('who is on the player\'s order stays with him, and a battalion or two are not fetched', () => {
    const { w, army } = campaign(24);
    w.settings.player = ENG;
    w.playerOrders.set(army[0]!, { kind: PlayerOrderKind.march, until: w.tick + 999, through: false });
    expect(leavingOf(w, ENG)[0]!.ids).not.toContain(army[0]);
    expect(leavingOf(w, ENG)[0]!.ids.length).toBe(army.length - 1);
    w.playerOrders.clear();
    for (const k of army) w.formations.cols.strength[k] = 400;
    expect(leavingOf(w, ENG)).toEqual([]);
  }, 60_000);

  it('empty transports wait where an army is to come aboard, and nowhere else abroad', () => {
    for (const french of [24, 4]) {
      const { w, carriers } = campaign(french);
      const [port] = [portBy(w, CORUNNA)];
      const c = portSeaOf(w)[leavingOf(w, ENG)[0]?.port ?? port]!;
      const f = w.formations.cols;
      const [one] = carriers as [number];
      [f.x[one], f.y[one]] = [(c % W) + 0.5, Math.floor(c / W) + 0.5];
      expect(awaited(w, one, leavingOf(w, ENG))).toBe(french === 24);
      w.settings.aiEnabled = true;
      for (let q = 0; q < 24 * 7; q++) {
        w.tick++;
        navalAi(w);
      }
      expect(f.moving[one] === 1, `${french} French`).toBe(french !== 24);
    }
  }, 60_000);

  it('nobody is put ashore where he would have to leave again', () => {
    const { w } = campaign(24);
    const c = cellAt(ASTORGA);
    const division = w.formations.cols.strength[stand(w, ENG, 1, PLYMOUTH)[0]!]!;
    // With the eight there against 24 French: not with four more, but with enough of them, or with Spaniards by.
    expect([4, 40].map((k) => wouldStand(w, ENG, c, k * division))).toEqual([false, true]);
    stand(w, ESP, 26, ASTORGA);
    expect(wouldStand(w, ENG, c, 4 * division)).toBe(true);
  }, 60_000);

  it('and that is asked of the place where he goes ashore, and of those on their way there too', () => {
    const { w } = atWar([FRA], [ENG, ESP]);
    const port = w.ports[portBy(w, NANTES)]!.cell;
    const { land } = landingOf(w, port, ENG)!;
    stand(w, ENG, 1, YORK);
    stand(w, FRA, 3, LANDERNEAU, false);
    // Nantes' ships lie at the mouth of its river, four cells nearer to Landerneau.
    expect([apart(port, cellAt(LANDERNEAU)) > 16, apart(land, cellAt(LANDERNEAU)) < 16]).toEqual([true, true]);
    const division = w.formations.cols.strength[stand(w, ENG, 1, YORK)[0]!]!;
    expect([2, 6].map((k) => wouldStand(w, ENG, port, k * division))).toEqual([false, true]);
    aboard(w, 4, NANTES);
    expect(wouldStand(w, ENG, port, 2 * division)).toBe(true);
  }, 60_000);

  it('who is at sea turns back where the enemy\'s army has come there since, and is home with all his men', () => {
    /** Divisions bound for Cherbourg, and `french` come to Carhaix when they are a day out: whether the first is on his way home two days later. */
    const turned = (count: number, french: number, change?: (w: World, men: number[], fleets: number[]) => void): { back: boolean; sim: ReturnType<typeof atWar>['sim']; w: World; men: number[]; home: number } => {
      const { sim, w } = atWar([FRA], [ENG, ESP]);
      const home = navOf(w).grid.component[capitalCell(w, ENG)]!;
      const { men, fleets } = aboard(w, count, CHERBOURG);
      stand(w, FRA, french, CARHAIX, false);
      change?.(w, men, fleets);
      w.settings.aiEnabled = true;
      w.tick += 24 - (w.tick % 24);
      invasionAi(w);
      return { back: navOf(w).grid.component[w.embarked.get(men[0]!)!.land] === home, sim, w, men, home };
    };
    expect([2, 3].map((k) => turned(2, k).back)).toEqual([false, true]);
    // Two groups bound for there are enough together.
    expect(turned(4, 3).back).toBe(false);
    // Not from a fight at sea, and not on the player's order.
    expect(turned(2, 3, (w, _, fleets) => void (w.formations.cols.engaged[fleets[0]!] = 1)).back).toBe(false);
    expect(turned(2, 3, (w, men) => void w.playerOrders.set(men[0]!, { kind: PlayerOrderKind.march, until: w.tick + 999, through: false })).back).toBe(false);
    // Nor the player's landing, whoever leads the rest of his armies.
    expect(turned(2, 3, (w, _, fleets) => void w.landings.set(1, { fleets } as never)).back).toBe(false);
    // Nor from land that is its own.
    expect(turned(2, 3, (w, men) => void (w.cells.owner[w.embarked.get(men[0]!)!.land] = ENG)).back).toBe(false);
    // Nor one who can go home over land: Spain's from the same coast.
    {
      const { w } = atWar([FRA], [ENG, ESP]);
      const [fleet] = ships(w, ESP, 'troopship_group', 1, portBy(w, CORUNNA)) as [number];
      const [man] = stand(w, ESP, 1, CORUNNA) as [number];
      const c = cellAt(CHERBOURG);
      expect(tryLanding(w, man, (c % W) + 0.5, Math.floor(c / W) + 0.5, fleet)).toBe(0);
      const { land } = w.embarked.get(man)!;
      stand(w, FRA, 3, CARHAIX, false);
      w.settings.aiEnabled = true;
      w.tick += 24 - (w.tick % 24);
      invasionAi(w);
      expect(w.embarked.get(man)!.land).toBe(land);
    }
    const { sim, w, men, home } = turned(2, 3);
    const number = men.reduce((k, a) => k + w.formations.cols.strength[a]!, 0);
    w.settings.aiEnabled = false;
    while (w.embarked.size > 0 && w.tick < 24 * 30) sim.step(1);
    expect(men.map((a) => navOf(w).grid.component[placeOf(w, a)])).toEqual([home, home]);
    expect(men.reduce((k, a) => k + w.formations.cols.strength[a]!, 0)).toBeCloseTo(number, 3);
    expect(rests(w, ENG)).toBe(true);
  }, 120_000);

  /** Where Britain's army at Plymouth is shipped to on the day it is its turn: a cell, -1 for nowhere. */
  const shipped = (w: World): number => {
    w.settings.aiEnabled = true;
    for (let d = 0; d < 7; d++) {
      w.tick += 24;
      invasionAi(w);
    }
    return [...w.embarked.values()][0]?.target ?? -1;
  };
  /** Britain's army and its ships at Plymouth, `allies` with it, and a French army at a place. */
  const atPlymouth = (allies: number[], french: Place | null): World => {
    const { w } = atWar([FRA], [ENG, ...allies]);
    const at = portBy(w, PLYMOUTH);
    stand(w, ENG, 8, PLYMOUTH);
    ships(w, ENG, 'line_squadron', 6, at);
    ships(w, ENG, 'troopship_group', 5, at);
    // (On ground that is not theirs yet: no front but the one there was.)
    if (french) stand(w, FRA, 24, french, false);
    return w;
  };

  it('no landing is made where it would have to leave again, and none while it rests', () => {
    const open = atPlymouth([ESP], null);
    const there = shipped(open);
    expect(apart(there, cellAt(CHERBOURG))).toBeLessThan(4);
    // A French army at Carhaix: out of the landings' own count (ten cells), and near enough to come.
    const w = atPlymouth([ESP], CARHAIX);
    expect(apart(there, cellAt(CARHAIX))).toBeGreaterThan(10);
    expect(wouldStand(w, ENG, there, 8 * 12_000)).toBe(false);
    const other = shipped(w);
    expect(other).not.toBe(there);
    if (other >= 0) expect(wouldStand(w, ENG, other, 8 * 12_000)).toBe(true);
    const home = atPlymouth([ESP], null);
    home.wars.list[0]!.back = [[ENG, home.tick]];
    expect(shipped(home)).toBe(-1);
  }, 120_000);

  it('the place is one for the men there are, and who is too few at the port waits for the rest', () => {
    /** One division at Plymouth, eleven at York or in Ireland, and `french` at Carhaix. */
    const world = (at2: Place, french = 1): { w: World; first: number; rest: number[] } => {
      const { w } = atWar([FRA], [ENG, ESP]);
      const at = portBy(w, PLYMOUTH);
      const [first] = stand(w, ENG, 1, PLYMOUTH) as [number];
      const rest = stand(w, ENG, 11, at2);
      ships(w, ENG, 'line_squadron', 6, at);
      ships(w, ENG, 'troopship_group', 5, at);
      stand(w, FRA, french, CARHAIX, false);
      return { w, first, rest };
    };
    const { w, first, rest } = world(YORK);
    const f = w.formations.cols;
    const there = cellAt(CHERBOURG);
    expect([1, 2].map((k) => wouldStand(w, ENG, there, k * f.strength[first]!))).toEqual([false, true]);
    expect(shipped(w)).toBe(-1);
    const sent = rest.filter((k) => f.moving[k] === 1);
    expect(sent.length).toBeGreaterThan(0);
    for (const k of sent) expect(apart(f.targetCell[k]!, cellAt(PLYMOUTH))).toBeLessThan(4);
    for (const k of sent) [f.x[k], f.y[k], f.moving[k]] = [f.x[first]!, f.y[first]!, 0];
    expect(apart(shipped(w), there)).toBeLessThan(4);
    expect(w.embarked.size).toBeGreaterThan(1);
    // With the others over the sea it goes by itself, to a place where it would stand.
    const apartFrom = world(CARLOW).w;
    const elsewhere = shipped(apartFrom);
    expect(apartFrom.embarked.size).toBe(1);
    expect(apart(elsewhere, there)).toBeGreaterThan(4);
    // Nor to one for the whole army, where a group of transports takes two divisions: two are too few before two French ones.
    const two = world(YORK, 2).w;
    expect([2, 3].map((k) => wouldStand(two, ENG, there, k * f.strength[first]!))).toEqual([false, true]);
    expect(apart(shipped(two), there)).toBeGreaterThan(4);
    expect(two.embarked.size).toBeGreaterThan(0);
  }, 120_000);

  it('ships with nobody of its army where they lie sail to it, though every coast is watched', () => {
    const { w } = atWar([FRA], [ENG]);
    const at = portBy(w, PLYMOUTH);
    stand(w, ENG, 12, CARLOW);
    ships(w, ENG, 'line_squadron', 6, at);
    const [fleet] = ships(w, ENG, 'troopship_group', 1, at) as [number];
    const f = w.formations.cols;
    w.ports.forEach((p) => {
      if (w.cells.controller[p.cell] !== FRA) return;
      const [k] = stand(w, FRA, 1, CARHAIX, false) as [number];
      [f.x[k], f.y[k], f.strength[k]] = [(p.cell % W) + 0.5, Math.floor(p.cell / W) + 0.5, 300];
    });
    expect(shipped(w)).toBe(-1);
    expect(f.moving[fleet]).toBe(1);
  }, 60_000);

  it('nor does its ferry carry it there', () => {
    const where = (french: Place | null): number => {
      const w = atPlymouth([ESP], french);
      // No landing in France: its garrisons stand at its ports on the Channel, and it holds the sea before the others.
      const [z, water, seas] = [seaOf(w), portSeaOf(w), seaControlOf(w)];
      const channel = z.zoneOf[water[portBy(w, PLYMOUTH)]!]!;
      w.ports.forEach((p, i) => {
        if (w.cells.controller[p.cell] !== FRA || water[i]! < 0) return;
        const zone = z.zoneOf[water[i]!]!;
        if (zone !== channel) seas.holder[zone] = FRA;
        else for (const k of stand(w, FRA, 6, PLYMOUTH, false)) [w.formations.cols.x[k], w.formations.cols.y[k]] = [(p.cell % W) + 0.5, Math.floor(p.cell / W) + 0.5];
      });
      return shipped(w);
    };
    expect(apart(where(null), cellAt(GIBRALTAR))).toBeLessThan(4);
    const other = where(MALAGA);
    expect(other).toBeGreaterThan(0);
    expect(apart(other, cellAt(GIBRALTAR))).toBeGreaterThan(20);
  }, 120_000);

  it('all of it goes, nobody to an enemy that he could beat on the way: that is left to who stays', () => {
    // The French main army four days off, one division of theirs two days off to the other side.
    const { w, army } = campaign(0);
    stand(w, FRA, 24, BURGOS);
    stand(w, FRA, 1, OVIEDO);
    // Four more of Britain's, a little farther from that one and out of the main army's reach.
    const others = stand(w, ENG, 4, RIBADEO);
    expect(leavingOf(w, ENG).map((l) => l.ids.length)).toEqual([army.length]);
    plan(w);
    expect(going(w, army, OVIEDO)[0]).toBe(0);
    expect(going(w, others, OVIEDO)[0]).toBeGreaterThan(1);
  }, 60_000);

  it('the generals send it toward the port and not to where it stands three cells from the enemy', () => {
    const { w, army } = campaign(0);
    // The French two days off.
    stand(w, FRA, 24, [-5.2, 42.2]);
    plan(w);
    const f = w.formations.cols;
    const goal = w.ports[leavingOf(w, ENG)[0]!.port]!.cell;
    for (const a of army) expect([f.moving[a], apart(f.targetCell[a]!, goal) < apart(cellAt(ASTORGA), goal)], String(a)).toEqual([1, true]);
    invasionAi(w);
  }, 60_000);
});
