import { describe, expect, it } from 'vitest';
import { geometryOf } from '../../src/shared/scenarios';
import { planArmies } from '../../src/sim/ai/fieldArmies';
import { beginMassing, MASS_DAYS, MASS_NEAR_CELLS, MASS_READY, MASS_SEEN, massPoints, massStep } from '../../src/sim/ai/massing';
import { cellOf } from '../../src/sim/data/terrain';
import { TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { leaveAlliance } from '../../src/sim/systems/alliances';
import { capitalCell } from '../../src/sim/systems/capitals';
import { cellDist, destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import { orderMove } from '../../src/sim/systems/movement';
import { navOf, type World } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';
import { BattleBook } from '../helpers/battleInvariants';
import { id1805 as id, tag1805 } from '../helpers/risingInvariants';

// ROADMAP R561, ADR-1446: a state in a war of years may prepare another war (R535), and its generals bring its army to that border: whoever is in none of their armies
// goes there. The day's step of the massing had sent them, and the generals, who knew of no such war, had halted them again: Napoleon's army never came to Austria's border.
// Ten years by hand: `npx tsx tools/diag/warList.ts --world 1805 --seeds 1 --lines`.

const { w: W, h: H } = geometryOf('1805', 'M');
const [ENG, ESP, PTG, FRA, HAB] = [id('ENG'), id('ESP'), id('PTG'), id('FRA'), id('HAB')];
type Place = readonly [lon: number, lat: number];
const CORUNNA: Place = [-8.2, 43.2];
const LEON: Place = [-5.6, 42.6];
const SARAGOSSA: Place = [-0.9, 41.6];
const SEVILLE: Place = [-5.8, 37.4];
const STRASBOURG: Place = [7.5, 48.4];
const BURGOS: Place = [-3.7, 42.3];
const VALLADOLID: Place = [-4.7, 41.6];
const MARSEILLES: Place = [5.5, 43.6];
const LYONS: Place = [4.8, 45.8];
const MEAUX: Place = [3.2, 48.9];
const PAU: Place = [-0.4, 43.3];
const SEGOVIA: Place = [-4.1, 41];
const TALAVERA: Place = [-4.83, 39.96];
/** Its cell; a cell is its own. */
const cellAt = (at: Place | number): number => {
  if (typeof at === 'number') return at;
  const [x, y] = cellOf(at[0], at[1], W, H).map(Math.floor) as [number, number];
  return y * W + x;
};

/** `foes` in Britain's war alone, nobody in the field and nobody at Gibraltar, no AI and no rising. */
function world(...foes: number[]): { sim: Sim; w: World } {
  const sim = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', 'M'), options: { size: 'M' } });
  const w = sim.world;
  w.risings = null;
  w.settings.aiEnabled = false;
  for (const f of w.formations.ids()) destroyFormation(w, f);
  for (const x of [...w.wars.list]) w.wars.end(x);
  expect(w.warfare!.longWar(w.wars.start([ENG], foes, w.tick))).not.toBeNull();
  const land = navOf(w).grid.component;
  for (let c = 0; c < land.length; c++) if (land[c] === land[cellAt(SARAGOSSA)] && w.cells.controller[c] === ENG) w.setController(c, ESP);
  return { sim, w };
}
/** `count` line divisions of nation `n` at a place. */
function stand(w: World, n: number, count: number, at: Place | number): number[] {
  const t = TEMPLATES_1805.findIndex((q) => q.id === 'line_division');
  const c = cellAt(at);
  return Array.from({ length: count }, () => {
    const f = w.formations.create();
    const k = w.formations.cols;
    [k.nation[f], k.template[f], k.x[f], k.y[f], k.supply[f], k.org[f]] = [n, t, (c % W) + 0.5, Math.floor(c / W) + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
}
/** Nation `n` holds the land within `r` cells of cell `at`. */
function hold(w: World, n: number, at: number, r: number): void {
  const [x, y] = [at % W, Math.floor(at / W)];
  for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.controller[c] !== 0 && Math.hypot((c % W) - x, Math.floor(c / W) - y) <= r) w.setController(c, n);
}
/** Where formation `f` is ordered to: a cell, -1 for nowhere. */
const bound = (w: World, f: number): number => (w.formations.cols.moving[f] === 1 ? w.formations.cols.targetCell[f]! : -1);
const near = (w: World, f: number, points: readonly number[]): boolean => points.some((p) => cellDist(w, w.formations.cols.x[f]!, w.formations.cols.y[f]!, (p % W) + 0.5, Math.floor(p / W) + 0.5) <= w.atSize(MASS_NEAR_CELLS));

interface Told {
  days: number;
  /** Who was on the way to the border as the generals planned, and was so no more after it, though not there. */
  halted: number;
  /** The orders the day's step of the massing gave to the men of who has generals at war. */
  byStep: number;
  /** By formation, how often it was turned from the border to another place. */
  turned: Map<number, number>;
}
/** The days until `done`, or `most`: each morning the massing's step, and four times a day the plans of the generals; what became of the men of `n` bound for its border with `t`. */
function days(sim: Sim, n: number, t: number, most: number, done: () => boolean): Told {
  const w = sim.world;
  const f = w.formations.cols;
  const mine = (): number[] => w.formations.ids().filter((k) => f.nation[k] === n);
  const told: Told = { days: 0, halted: 0, byStep: 0, turned: new Map() };
  for (; told.days < most && !done(); told.days++) {
    const before = new Map(mine().map((k) => [k, bound(w, k)]));
    massStep(w, w.tick / 24, () => true);
    told.byStep += mine().filter((k) => bound(w, k) !== before.get(k)).length;
    for (let q = 0; q < 4; q++) {
      // (Until the war is declared: then its armies are those of a war.)
      const points = w.massing.size > 0 ? massPoints(w, n, t) : [];
      const on = mine().filter((k) => points.includes(bound(w, k)));
      planArmies(w);
      for (const k of on) {
        const to = bound(w, k);
        if (to < 0) told.halted++;
        else if (!points.includes(to)) told.turned.set(k, (told.turned.get(k) ?? 0) + 1);
      }
      sim.step(6);
    }
  }
  return told;
}

describe('an army brought to a border by a state in a war of years (ROADMAP R561)', () => {
  it('goes there as fast as it can march, but for whom the war at hand has a use for, who are never sent to and fro', () => {
    const { sim, w } = world(ESP);
    // The British ashore in Galicia; Spain has an army by them, and another at the far end of the land.
    hold(w, ENG, cellAt(CORUNNA), w.atSize(8));
    stand(w, ENG, 2, CORUNNA);
    const north = stand(w, ESP, 4, LEON);
    const rest = stand(w, ESP, 12, SARAGOSSA);
    expect(beginMassing(w, ESP, PTG, 0)).toBe(true);
    let last = massPoints(w, ESP, PTG);
    const sent: boolean[] = [];
    const told = days(sim, ESP, PTG, MASS_DAYS, () => {
      if (w.wars.atWar(ESP, PTG)) return true;
      last = massPoints(w, ESP, PTG);
      if (w.tick > 0) sent.push(north.every((k) => bound(w, k) >= 0 && !last.includes(bound(w, k))));
      return false;
    });
    expect(w.wars.atWar(ESP, PTG), `after ${told.days} days`).toBe(true);
    expect(told.days).toBeLessThan(MASS_DAYS / 2);
    expect([told.halted, told.byStep, [...told.turned.values()].filter((k) => k > 1)]).toEqual([0, 0, []]);
    const there = [...north, ...rest].filter((k) => w.formations.has(k) && near(w, k, last));
    expect(there.length / (north.length + rest.length)).toBeGreaterThanOrEqual(MASS_READY);
    // Those who were by the British were sent at them on the first day, and are on the way there still.
    expect(new Set(sent)).toEqual(new Set([true]));
  }, 60_000);

  it('is there as soon as that of a state at peace, where the war of years has no front', () => {
    const [war, peace] = [world(ESP), world(ESP)];
    for (const x of [...peace.w.wars.list]) peace.w.wars.end(x);
    const [a, b] = [war, peace].map(({ sim, w }) => {
      stand(w, ESP, 12, SARAGOSSA);
      expect(beginMassing(w, ESP, PTG, 0)).toBe(true);
      return days(sim, ESP, PTG, MASS_DAYS, () => w.wars.atWar(ESP, PTG));
    }) as [Told, Told];
    expect(b.days).toBeLessThan(MASS_DAYS / 2);
    expect(Math.abs(a.days - b.days)).toBeLessThanOrEqual(1);
    // By the generals in the one, by the day's step in the other.
    expect([a.halted, a.byStep, b.byStep > 0]).toEqual([0, 0, true]);
  }, 60_000);

  it('leaves it for no front far off nor a landing at home, but for an enemy on the road or before the capital: after all others there, and no more than that takes', () => {
    const { sim, w } = world(FRA, ESP);
    // The British in Castile, with a French army before them; the rest of it at Lyons, for Austria's border.
    hold(w, ENG, cellAt(VALLADOLID), w.atSize(6));
    stand(w, ENG, 3, VALLADOLID);
    stand(w, FRA, 6, BURGOS);
    const rest = stand(w, FRA, 24, LYONS);
    expect(beginMassing(w, FRA, HAB, 0)).toBe(true);
    const isBound = (k: number): boolean => massPoints(w, FRA, HAB).includes(bound(w, k));
    const never = (): boolean => false;
    const first = days(sim, FRA, HAB, 2, never);
    const home = rest.filter((k) => !isBound(k));
    expect([first.halted, first.turned.size]).toEqual([0, 0]);
    expect([home.length, rest.length - home.length]).toEqual([3, 21]);
    // The road of those who march, and the cell of it so far ahead of them.
    const one = rest.find(isBound)!;
    const [x, y] = [w.formations.cols.x[one]!, w.formations.cols.y[one]!];
    const road = [...w.paths.get(one)!];
    const ahead = (far: number): number => road.find((c) => cellDist(w, x, y, (c % W) + 0.5, Math.floor(c / W) + 0.5) >= w.atSize(far))!;
    const start = sim.save();
    /** What a day's plans make of a British army of `count` divisions at a place: how many leave the road to the border, and how many of those at home go; `alone`: with nobody at home; `theirs`: what they hold is Britain's. */
    const met = (count: number, at: Place | number, alone = false, theirs = false): { left: number; went: number } => {
      sim.load(start);
      hold(w, ENG, cellAt(at), w.atSize(2));
      if (alone) home.forEach((k) => destroyFormation(w, k));
      if (theirs) for (let c = 0; c < W * H; c++) if (w.cells.controller[c] === ENG && w.cells.owner[c] === FRA) w.setOwner(c, ENG);
      stand(w, ENG, count, at);
      const told = days(sim, FRA, HAB, 1, never);
      expect(told.halted).toBe(0);
      return { left: told.turned.size, went: home.filter((k) => !alone && bound(w, k) >= 0 && !isBound(k)).length };
    };
    // Twice the might of eight divisions is twelve of the French.
    expect(met(5, VALLADOLID)).toEqual({ left: 0, went: 3 });
    expect(met(1, MARSEILLES)).toEqual({ left: 0, went: 2 });
    expect(met(8, MARSEILLES)).toEqual({ left: 0, went: 3 });
    const many = met(8, MEAUX);
    expect(many.went).toBe(3);
    expect(many.left).toBeGreaterThan(5);
    expect(many.left).toBeLessThan(12);
    // On the road: a week's march ahead of them, and two days': as many of them as those at home, who are a day behind them, leave to be done (ROADMAP R566; five and six had gone, and nobody from home).
    expect(met(3, ahead(9)).left).toBe(0);
    expect([3, 4].map((k) => met(k, ahead(4)))).toEqual([{ left: 2, went: 3 }, { left: 3, went: 3 }]);
    // Land there that nobody stands on is for those at home, and with nobody at home for none of those who pass (ROADMAP R566); what is Britain's now, though it was France's, is for them.
    expect(met(0, ahead(4))).toEqual({ left: 0, went: 2 });
    const middle = navOf(w).graph.centre.find((c, a) => a > 0 && c >= 0 && w.cells.province[c] === a && w.cells.owner[c] === FRA && Math.abs(cellDist(w, x, y, (c % W) + 0.5, Math.floor(c / W) + 0.5) - w.atSize(4)) < w.atSize(0.7));
    expect([met(0, middle!, true), met(0, middle!, true, true)]).toEqual([{ left: 0, went: 0 }, { left: 2, went: 0 }]);
  }, 60_000);

  it('sends nobody there who has a beaten enemy by him: he would be called back as soon as that one stands (ROADMAP R564)', () => {
    interface Case {
      foe: Place;
      /** Whose the three and the twelve are, where they stand, and on whom the war is prepared. */
      n?: number;
      on?: number;
      at?: Place;
      rest?: Place;
      change?: (w: World, foe: number, three: number[], points: readonly number[]) => void;
    }
    /** Where three divisions go on a day with a British one ashore at a place, and whether of twelve others some go to the border: Spain's at Saragossa and at Valencia, before Portugal. */
    const sent = ({ foe, n = ESP, on = PTG, at = SARAGOSSA, rest = [-0.5, 39.5], change = () => {} }: Case): [string, boolean] => {
      const { sim, w } = world(n);
      hold(w, ENG, cellAt(foe), w.atSize(1));
      const three = stand(w, n, 3, at);
      const twelve = stand(w, n, 12, rest);
      const [british] = stand(w, ENG, 1, foe) as [number];
      expect(beginMassing(w, n, on, 0)).toBe(true);
      const points = massPoints(w, n, on);
      change(w, british, three, points);
      days(sim, n, on, 1, () => false);
      const to = new Set(three.map((k) => (bound(w, k) < 0 ? 'nowhere' : points.includes(bound(w, k)) ? 'border' : 'enemy')));
      return [[...to].sort().join(), twelve.some((k) => points.includes(bound(w, k)))];
    };
    const beaten = (w: World, foe: number): void => void (w.formations.cols.retreat[foe] = 96);
    // Calatayud is 4 cells from them, Tudela 6. They go for the British there, whoever is over to the border. While those go back, two take the land back that they are on, as any that nobody stands on
    // (ROADMAP R566), and the third goes to the border from Tudela alone.
    const [CALATAYUD, TUDELA, DEAL, CALAIS, BAYONNE]: Place[] = [[-1.64, 41.35], [-1.6, 42.06], [1.3, 51.2], [1.9, 50.85], [-1.4, 43.5]];
    expect(sent({ foe: CALATAYUD! })).toEqual(['border,enemy', true]);
    expect(sent({ foe: CALATAYUD!, change: beaten })).toEqual(['enemy,nowhere', true]);
    expect(sent({ foe: TUDELA!, change: beaten })).toEqual(['border,enemy', true]);
    // Over the water he is out of reach, and holds nobody: one at Deal, 4 cells from the French at Calais, who fight at Bayonne.
    const atBayonne = (w: World, foe: number): void => {
      beaten(w, foe);
      hold(w, ENG, cellAt(BAYONNE!), w.atSize(1));
      stand(w, ENG, 1, BAYONNE!);
    };
    expect(sent({ foe: DEAL!, n: FRA, on: HAB, at: CALAIS!, rest: PAU, change: atBayonne })[0]).toBe('border');
    // Who is on the way there already goes on past such a one.
    const onTheWay = (w: World, foe: number, three: number[], points: readonly number[]): void => {
      beaten(w, foe);
      for (const k of three) expect(orderMove(w, k, (points[0]! % W) + 0.5, Math.floor(points[0]! / W) + 0.5)).toBe(true);
    };
    expect(sent({ foe: CALATAYUD!, change: onTheWay })).toEqual(['border', true]);
  }, 60_000);

  it('calls for an enemy by the road who is not on it before who is, though that one is nearer: of two each was called in his turn and sent back to it (ROADMAP R566)', () => {
    const { sim, w } = world(ESP);
    const [CALATAYUD, HUESCA]: Place[] = [[-1.64, 41.35], [-0.4, 42.1]];
    hold(w, ENG, cellAt(CALATAYUD!), w.atSize(1));
    // One division is enough for them.
    w.formations.cols.strength[stand(w, ENG, 1, CALATAYUD!)[0]!]! *= 0.4;
    const [by] = stand(w, ESP, 1, HUESCA!) as [number];
    const [on] = stand(w, ESP, 1, SARAGOSSA) as [number];
    stand(w, ESP, 12, [-0.5, 39.5]);
    expect(beginMassing(w, ESP, PTG, 0)).toBe(true);
    const [to] = massPoints(w, ESP, PTG) as [number];
    const start = sim.save();
    /** Where the two go on a day's plans, with the nearer one on the way to the border or not. */
    const go = (way: boolean): string[] => {
      sim.load(start);
      if (way) expect(orderMove(w, on, (to % W) + 0.5, Math.floor(to / W) + 0.5)).toBe(true);
      days(sim, ESP, PTG, 1, () => false);
      return [by, on].map((k) => (massPoints(w, ESP, PTG).includes(bound(w, k)) ? 'border' : bound(w, k) >= 0 ? 'enemy' : 'nowhere'));
    };
    expect([go(false), go(true)]).toEqual([['border', 'enemy'], ['enemy', 'border']]);
  }, 60_000);

  it('has two fifths of the army left at the war at hand, and more only on its own country\'s land', () => {
    const { sim, w } = world(FRA, ESP);
    hold(w, ENG, cellAt(VALLADOLID), w.atSize(6));
    stand(w, ENG, 12, VALLADOLID);
    const all = stand(w, FRA, 30, BURGOS);
    /** How many are sent at the British, and how many to Austria's border, on a day's plans. */
    const sent = (): [number, number] => {
      days(sim, FRA, HAB, 1, () => false);
      const bounds = all.map((k) => bound(w, k)).filter((c) => c >= 0);
      const there = bounds.filter((c) => massPoints(w, FRA, HAB).includes(c)).length;
      return [bounds.length - there, there];
    };
    const start = sim.save();
    // Twice the might of twelve takes seventeen of the French.
    const [before] = sent();
    expect(before).toBeGreaterThan(15);
    sim.load(start);
    expect(beginMassing(w, FRA, HAB, 0)).toBe(true);
    expect(sent()).toEqual([12, 18]);
    // As they are on French ground.
    sim.load(start);
    for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.controller[c] === ENG && w.cells.owner[c] === ESP) w.setOwner(c, FRA);
    expect(beginMassing(w, FRA, HAB, 0)).toBe(true);
    expect(sent()[0]).toBeGreaterThan(15);
  }, 60_000);

  it('answers one that is brought to its own border, as long as that is told of', () => {
    const { sim, w } = world(ESP);
    leaveAlliance(w, ESP);
    hold(w, ENG, cellAt(CORUNNA), w.atSize(8));
    stand(w, ENG, 2, CORUNNA);
    stand(w, ESP, 4, LEON);
    const south = stand(w, ESP, 12, SEVILLE);
    // France's: a third of it at the Pyrenees, seen, and too few for a war; the others are kept on the Rhine.
    const [, second] = massPoints(w, FRA, ESP);
    const at = stand(w, FRA, 4, [0, 0]);
    const home = stand(w, FRA, 8, STRASBOURG);
    const keep = (): boolean => {
      for (const [ids, c] of [[at, second!], [home, cellAt(STRASBOURG)]] as const) {
        for (const k of ids) if (w.formations.has(k)) [w.formations.cols.x[k], w.formations.cols.y[k], w.formations.cols.moving[k]] = [(c % W) + 0.5, Math.floor(c / W) + 0.5, 0];
      }
      return false;
    };
    keep();
    expect(beginMassing(w, FRA, ESP, 0)).toBe(true);
    const there = (): number => south.filter((k) => massPoints(w, ESP, FRA).includes(bound(w, k)) || near(w, k, massPoints(w, ESP, FRA))).length;
    const told = days(sim, ESP, FRA, 5, keep);
    expect([w.massTold.has(FRA), w.wars.atWar(FRA, ESP)]).toEqual([true, false]);
    expect(there()).toBeGreaterThan(south.length / 2);
    expect([told.halted, told.byStep]).toEqual([0, 0]);
    // Days on which fewer are seen there halt nobody.
    for (const k of at.slice(1)) destroyFormation(w, k);
    expect(1 / (1 + home.length)).toBeLessThan(MASS_SEEN);
    const after = days(sim, ESP, FRA, 5, keep);
    expect(there()).toBeGreaterThan(south.length / 2);
    expect([after.halted, after.byStep]).toEqual([0, 0]);
  }, 60_000);

  it('the checker says of one that it is halted on its way there, or turned round time and again; not of one that is there, fights or goes back, nor when the war is given up', () => {
    const { sim, w } = world(ESP);
    const f = (): World['formations']['cols'] => w.formations.cols;
    const all = stand(w, ESP, 12, SARAGOSSA);
    expect(beginMassing(w, ESP, PTG, 0)).toBe(true);
    // The hour of the day in which Spain's generals plan.
    const sent = (): number[] => all.filter((x) => massPoints(w, ESP, PTG).includes(bound(w, x)));
    for (let q = 0; q < 4 && sent().length === 0; q++) {
      if (q > 0) sim.step(6);
      planArmies(w);
    }
    const [k] = sent() as [number];
    const to = bound(w, k);
    expect(to).toBeGreaterThan(0);
    const start = sim.save();
    /** What is said of an hour in which `change` befalls it. */
    const said = (change: () => void, book = new BattleBook(tag1805, '1805')): string[] => {
      book.open(w);
      change();
      return book.check(w, []).filter((x) => x.startsWith('border'));
    };
    const halt = (): void => void (f().moving[k] = 0);
    expect(said(halt)).toEqual(["border: a formation of ESP's was halted on its way to its border with PTG"]);
    const cases: [what: string, change: () => void][] = [
      ['it goes on', () => undefined],
      ['it is there', () => (halt(), void ([f().x[k], f().y[k]] = [(to % W) + 0.5, Math.floor(to / W) + 0.5]))],
      ['it fights', () => (halt(), void (f().engaged[k] = 1))],
      ['it goes back', () => (halt(), void (f().retreat[k] = 9))],
      ['the war is given up', () => (halt(), void w.massing.delete(ESP))],
      ['another war comes, which ends that with the day', () => (halt(), void w.wars.start([FRA], [ESP], w.tick))],
      ['it is no more', () => destroyFormation(w, k)],
    ];
    for (const [what, change] of cases) {
      sim.load(start);
      expect(said(change), what).toEqual([]);
    }
    // To and fro between the border and a place at hand; to one far off, which is not to be, but where an enemy stands before the capital.
    const toAndFro = (place: Place | number, enemy?: Place, holds = false): string[] => {
      sim.load(start);
      if (enemy && holds) w.setController(cellAt(enemy), ENG);
      else if (enemy) stand(w, ENG, 1, enemy);
      const book = new BattleBook(tag1805, '1805');
      return Array.from({ length: 4 }, () => [typeof place === 'number' ? place : cellAt(place), to].flatMap((c) => said(() => void (f().targetCell[k] = c), book))).flat();
    };
    const often = "border: a formation of ESP's was turned round 3 times on its way to its border with PTG";
    const far = "border: a formation of ESP's was called to a place far off on its way to its border with PTG";
    expect(toAndFro(PAU)).toEqual([often]);
    expect(toAndFro(LEON)).toEqual([far, far, far, far]);
    expect(toAndFro(LEON, CORUNNA)).toEqual([far, far, far, far]);
    expect(toAndFro(LEON, SEGOVIA)).toEqual([often]);
    // But back to the capital itself, or a little over sixteen cells toward it, and for land that an enemy holds before it, where none of his stands.
    expect(toAndFro(capitalCell(w, ESP))).toEqual([often]);
    sim.load(start);
    const [x, y, X, Y] = [f().x[k]!, f().y[k]!, w.nations.cols.capitalX[ESP]!, w.nations.cols.capitalY[ESP]!];
    const toward = (cells: number): number => Math.floor(y + ((Y - y) * cells) / Math.hypot(X - x, Y - y)) * W + Math.floor(x + ((X - x) * cells) / Math.hypot(X - x, Y - y));
    const near = toward(16.8);
    expect(near).not.toBe(capitalCell(w, ESP));
    expect(Math.hypot((near % W) + 0.5 - x, Math.floor(near / W) + 0.5 - y)).toBeGreaterThan(16);
    expect(toAndFro(near)).toEqual([often]);
    expect(toAndFro(toward(-18))).toEqual([far, far, far, far]);
    expect(toAndFro(TALAVERA)).toEqual([far, far, far, far]);
    expect(toAndFro(TALAVERA, TALAVERA, true)).toEqual([often]);
    expect(toAndFro(LEON, LEON, true)).toEqual([far, far, far, far]);
  }, 60_000);
});
