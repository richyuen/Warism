import { describe, expect, it } from 'vitest';
import { geometryOf } from '../../src/shared/scenarios';
import { planArmies } from '../../src/sim/ai/fieldArmies';
import { cellOf } from '../../src/sim/data/terrain';
import { TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import { navOf, type World } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';
import { BattleBook } from '../helpers/battleInvariants';
import { id1805 as id, tag1805 } from '../helpers/risingInvariants';

// ROADMAP R566, ADR-1454: in 1812 a French army of 320,000 stood half a year by Narbonne before one of 334,000, and Spain held a third of France with nobody on it: that one army was a place that took
// everybody, and the land behind it got nobody. In other games the six places a plan had were armies all, and lost land was none of them; or all of Russia's army was for the strongest French one, before Cádiz. Ten years by hand: `npx tsx tools/diag/diploInvariants.ts 9 scenario 3650 400 1 --world 1805 --size XL`.

const { w: W, h: H } = geometryOf('1805', 'M');
const [ENG, FRA, ITK, ESP, BAT] = [id('ENG'), id('FRA'), id('ITK'), id('ESP'), id('BAT')];
type Place = readonly [lon: number, lat: number];
const BAYONNE: Place = [-1.4, 43.5];
const BORDEAUX: Place = [-0.6, 44.8];
const BOURGES: Place = [2.4, 47.1];
const LILLE: Place = [3.0, 50.5];
const CLERMONT: Place = [3.1, 45.8];
const TROYES: Place = [4.1, 48.3];
const RENNES: Place = [-1.7, 48.1];
const ROCHEFORT: Place = [-1.0, 45.9];
const ROUEN: Place = [1.1, 49.4];
const MILAN: Place = [9.2, 45.5];
const STRASBOURG: Place = [7.5, 48.4];
const PARIS: Place = [2.3, 48.9];
const NIORT: Place = [-0.5, 46.3];
const LIMOGES: Place = [1.26, 45.83];
const THIVIERS: Place = [0.9, 45.35];
const CHERBOURG: Place = [-1.6, 49.65];
const CORSICA: Place = [9.1, 42.2];
const LAVAL: Place = [-0.8, 48.1];
const POITIERS: Place = [0.3, 46.6];
const SEVILLE: Place = [-5.8, 37.4];
const cellAt = ([lon, lat]: Place): number => {
  const [x, y] = cellOf(lon, lat, W, H).map(Math.floor) as [number, number];
  return y * W + x;
};
const apart = (a: number, b: number): number => Math.hypot((a % W) - (b % W), Math.floor(a / W) - Math.floor(b / W));

/** The states of `side` at war with Britain. Nobody in the field, no AI, no rising. */
function world(side: number[]): { sim: Sim; w: World } {
  const sim = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', 'M'), options: { size: 'M' } });
  const w = sim.world;
  w.risings = null;
  w.settings.aiEnabled = false;
  for (const f of w.formations.ids()) destroyFormation(w, f);
  for (const x of [...w.wars.list]) w.wars.end(x);
  w.wars.start([ENG], side, w.tick);
  return { sim, w };
}
/** `count` line divisions of nation `n` at a place, on ground that it holds. */
function stand(w: World, n: number, count: number, at: Place): number[] {
  const t = TEMPLATES_1805.findIndex((q) => q.id === 'line_division');
  const c = cellAt(at);
  if (w.wars.atWar(n, w.cells.controller[c]!)) w.setController(c, n);
  return Array.from({ length: count }, () => {
    const f = w.formations.create();
    const k = w.formations.cols;
    [k.nation[f], k.template[f], k.x[f], k.y[f], k.supply[f], k.org[f]] = [n, t, (c % W) + 0.5, Math.floor(c / W) + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
}
/** What is within `r` cells of a place and `n` holds goes to Britain, but for what a fortress is of. */
function lose(w: World, n: number, at: Place, r: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < W * H; c++) if (w.cells.controller[c] === n && w.cells.owner[c] === n && apart(c, cellAt(at)) <= r) out.push(c);
  for (const c of out) w.setController(c, ENG);
  return out;
}
/** A day's plans. */
function plan(w: World): void {
  const from = w.tick;
  for (let q = 0; q < 4; q++) {
    w.tick = from + 6 * q;
    planArmies(w);
  }
  w.tick = from;
}
/** Of `ids`, who marches to one of `cells`, and who to anywhere else. */
function going(w: World, ids: readonly number[], cells: ReadonlySet<number>): [there: number, elsewhere: number] {
  const f = w.formations.cols;
  const goes = ids.filter((k) => f.moving[k] === 1);
  const there = goes.filter((k) => cells.has(f.targetCell[k]!)).length;
  return [there, goes.length - there];
}
/** How many of `cells` nation `n` holds not. */
const gone = (w: World, n: number, cells: Iterable<number>): number => [...cells].filter((c) => w.cells.controller[c] !== n).length;

describe('land that nobody stands on (ROADMAP R566)', () => {
  const brittany = (w: World, r = 4) => new Set(lose(w, FRA, RENNES, r));

  it('is for those who stay at home, a tenth of the army at the most, while all others go before an enemy that they are too few for', () => {
    const { sim, w } = world([FRA, ITK]);
    const army = stand(w, FRA, 30, BORDEAUX);
    const start = sim.save();
    const sent = (enemies: number, change: () => Set<number>, at = BAYONNE): [number, number] => {
      sim.load(start);
      const land = change();
      if (enemies > 0) stand(w, ENG, enemies, at);
      plan(w);
      return going(w, army, land);
    };
    // As many as they are: whoever may go, 25 of 30, goes there. Two divisions are the 15,000 men that a place takes; of wider land there are more places, for three.
    expect([sent(30, () => new Set()), sent(30, () => brittany(w)), sent(30, () => brittany(w, 9))]).toEqual([[0, 25], [2, 25], [3, 25]]);
    // Who sends no more than a corps to a war, while no enemy stands on his own land, has the more at home for it, and sends as many.
    const corps = (r: number) => (): Set<number> => {
      w.wars.list[0]!.corps = [[FRA, 0.15]];
      // (Half way between the two.)
      for (const k of army) [w.formations.cols.x[k], w.formations.cols.y[k]] = [(cellAt(CLERMONT) % W) + 0.5, Math.floor(cellAt(CLERMONT) / W) + 0.5];
      return brittany(w, r);
    };
    expect([sent(30, corps(4), MILAN), sent(30, corps(9), MILAN)]).toEqual([[2, 4], [3, 4]]);
    // With somebody on it, or by it (the wing of an army that is far off), it is for those who are left over, and nobody is. Italy's is not their own country's; nor is Britain's, though it was France's.
    const changed = (change: (land: Set<number>) => void) => (): Set<number> => {
      const land = brittany(w);
      change(land);
      return land;
    };
    expect(sent(30, changed(() => stand(w, ENG, 2, RENNES)))).toEqual([0, 25]);
    expect(sent(30, changed(() => ([[12, 1.24], [1, 0.26], [1, -0.72]] as const).forEach(([k, lon]) => stand(w, ENG, k, [lon, 48.1]))))).toEqual([0, 25]);
    expect(sent(30, () => new Set(lose(w, ITK, MILAN, 3)))).toEqual([0, 25]);
    expect(sent(30, changed((land) => land.forEach((c) => w.setOwner(c, ENG))))).toEqual([0, 25]);
    // With no enemy to go to it is what they are for, Italy's too; and of what is Britain's now though a war is for it, a plan has its six places and no more.
    expect(sent(0, () => new Set(lose(w, ITK, MILAN, 3)))[0]).toBeGreaterThan(1);
    const places = (owner: number): number => {
      const go = sent(0, () => {
        const land = new Set(lose(w, FRA, TROYES, 24));
        for (const c of land) w.setOwner(c, owner);
        return land;
      });
      expect(go[0]).toBeGreaterThan(12);
      const f = w.formations.cols;
      return new Set(army.filter((k) => f.moving[k] === 1).map((k) => f.targetCell[k]!)).size;
    };
    expect([places(FRA) > 6, places(ENG)]).toEqual([true, 6]);
  }, 60_000);

  it('is for the nearest of those before that enemy where nobody stays at home, a tenth of the army at the most, and for none of them where they are enough for him', () => {
    const { sim, w } = world([FRA]);
    // (In 1813 a border that was prepared held 85 of France's 157, and all others stood by Toulouse.) Five without the order to fight are the share that stays behind: whoever may go goes.
    const [far, by, unfit] = [stand(w, FRA, 13, CLERMONT), stand(w, FRA, 12, BORDEAUX), stand(w, FRA, 5, LILLE)];
    for (const k of unfit) w.formations.cols.org[k] = 0.1;
    const start = sim.save();
    const sent = (enemies: number, r: number, again = false): [there: number, elsewhere: number][] => {
      sim.load(start);
      const land = brittany(w, r);
      stand(w, ENG, enemies, BAYONNE);
      plan(w);
      const f = w.formations.cols;
      const those = [...far, ...by].filter((k) => f.moving[k] === 1 && land.has(f.targetCell[k]!));
      if (again) {
        // A day later, half way there, it is the same two that go on.
        const [x, y] = [cellAt(RENNES) % W, Math.floor(cellAt(RENNES) / W)];
        for (const k of those) {
          [f.x[k], f.y[k], f.moving[k]] = [x + 7.5, y + 0.5, 0];
          w.paths.delete(k);
        }
        w.tick += 24;
        plan(w);
        return [going(w, those, land), going(w, [...far, ...by], land)];
      }
      return [far, by].map((ids) => going(w, ids, land));
    };
    expect([17, 18, 30].map((k) => sent(k, 4))).toEqual([[[0, 13], [0, 12]], [[0, 13], [2, 10]], [[0, 13], [2, 10]]]);
    expect(sent(30, 9)).toEqual([[0, 13], [3, 9]]);
    expect(sent(30, 4, true)).toEqual([[2, 0], [2, 23]]);
  }, 60_000);

  it('has places of its own beside the six of a plan, though six armies stand in the land; and one that is all on its way back from a battle takes none of the six', () => {
    const { sim, w } = world([FRA]);
    const army = stand(w, FRA, 40, BOURGES);
    const start = sim.save();
    const six: Place[] = [BAYONNE, [6.0, 43.4], [7.5, 47.6], [2.2, 50.9], [-4.2, 48.4], [7.0, 50.9]];
    const all = [...six, CLERMONT];
    for (const [k, a] of all.entries()) for (const b of all.slice(0, k)) expect(apart(cellAt(a), cellAt(b))).toBeGreaterThan(16);
    /** By army of theirs how many go to it, and how many to the land about Troyes; with a seventh besides, the strongest and on its way back, or the weakest and on that land, which is no place as an army. */
    const sent = (seventh: 'beaten' | 'there' | null): [to: number[], land: number] => {
      sim.load(start);
      const f = w.formations.cols;
      for (const at of six) stand(w, ENG, 1, at);
      if (seventh === 'beaten') for (const k of stand(w, ENG, 4, CLERMONT)) f.retreat[k] = 40;
      if (seventh === 'there') f.strength[stand(w, ENG, 1, TROYES)[0]!]! *= 0.95;
      const land = new Set([cellAt(TROYES), ...lose(w, FRA, TROYES, 3)]);
      plan(w);
      const near = (at: Place): number => army.filter((k) => f.moving[k] === 1 && !land.has(f.targetCell[k]!) && apart(f.targetCell[k]!, cellAt(at)) < 9).length;
      return [all.map(near), going(w, army, land)[0]];
    };
    for (const seventh of [null, 'beaten', 'there'] as const) {
      const [to, land] = sent(seventh);
      expect([seventh, to.slice(0, 6).every((m) => m > 0), to[6], land > 1]).toEqual([seventh, true, 0, true]);
    }
  }, 60_000);

  it('and any other place has those who are near it, before the strongest army of theirs calls everybody from the other end of the world', () => {
    const { sim, w } = world([FRA, ESP]);
    const west = stand(w, FRA, 12, PARIS);
    const start = sim.save();
    /** How many go for the British by Strasbourg, and how many for those by Seville, of twelve about Paris. */
    const sent = (near: number, far: number): [near: number, far: number] => {
      sim.load(start);
      if (near > 0) stand(w, ENG, near, STRASBOURG);
      if (far > 0) stand(w, ENG, far, SEVILLE);
      plan(w);
      const f = w.formations.cols;
      const goes = west.filter((k) => f.moving[k] === 1);
      const east = goes.filter((k) => f.targetCell[k]! % W > cellAt(PARIS) % W).length;
      return [east, goes.length - east];
    };
    // Those by Seville are 88 cells off and need them all, those by Strasbourg 20.
    expect(apart(cellAt(PARIS), cellAt(SEVILLE))).toBeGreaterThan(60);
    expect(sent(0, 12)).toEqual([0, 10]);
    const [alone] = sent(2, 0);
    expect(alone).toBeGreaterThan(2);
    const [near, far] = sent(2, 12);
    expect([near, far]).toEqual([3, 7]);
  }, 60_000);

  it('is no less taken back from a vassal that broke away: it has an army, and is no unrest at home that five sixths of the ruler\'s stay for', () => {
    const { sim, w } = world([FRA]);
    const army = stand(w, FRA, 20, PARIS);
    const start = sim.save();
    // (In 1814 the Dutch held a third of France in one game, and its army stood still.) For a people of its own that rose it stays where unrest is, but for three.
    const sent = (end: 'vassal' | 'land'): number => {
      sim.load(start);
      w.wars.start([BAT], [FRA], w.tick).rising = { of: BAT, friends: [], end, lapsed: [] };
      stand(w, BAT, 14, LILLE);
      for (const c of lose(w, FRA, LILLE, 3)) w.setController(c, BAT);
      plan(w);
      return army.filter((k) => w.formations.cols.moving[k] === 1).length;
    };
    expect([sent('vassal'), sent('land')]).toEqual([17, 3]);
  }, 60_000);

  it('keeps who is on his way to it: the next day he is no nearer to the war than he was', () => {
    const { w } = world([FRA]);
    const f = w.formations.cols;
    const land = brittany(w);
    stand(w, FRA, 25, BORDEAUX);
    const home = stand(w, FRA, 5, LILLE);
    stand(w, ENG, 30, BAYONNE);
    plan(w);
    const sent = home.filter((k) => f.moving[k] === 1);
    expect([sent.length, going(w, sent, land)]).toEqual([2, [2, 0]]);
    // Half a day from it, and nearer to it than anybody is to the enemy.
    const [x, y] = [cellAt(RENNES) % W, Math.floor(cellAt(RENNES) / W)];
    for (const k of sent) {
      [f.x[k], f.y[k], f.moving[k]] = [x + 7.5, y + 0.5, 0];
      w.paths.delete(k);
    }
    expect(apart(cellAt(BORDEAUX), cellAt(BAYONNE))).toBeGreaterThan(7);
    w.tick += 24;
    plan(w);
    expect([going(w, sent, land), going(w, home, land)[0]]).toEqual([[2, 0], 2]);
  }, 60_000);

  it('is a place beside a fortress of theirs that is more than who may go can besiege (ROADMAP R568)', () => {
    const { sim, w } = world([FRA]);
    const army = stand(w, FRA, 30, BORDEAUX);
    const start = sim.save();
    const strasbourg = w.forts!.of(w).find((x) => x.name === 'Strasbourg')!;
    /** How many go to the land about Strasbourg, lost with the fortress or without, and how many to the fortress. */
    const sent = (walls: number | null): [land: number, fort: number] => {
      sim.load(start);
      const land = new Set(lose(w, FRA, STRASBOURG, 4));
      const fort = w.forts!.of(w).find((x) => x.name === 'Strasbourg')!;
      if (walls === null) for (const c of [fort.cell, ...fort.reach]) w.setController(c, FRA);
      else fort.garrison = walls;
      stand(w, ENG, 30, BAYONNE);
      plan(w);
      return [going(w, army, land)[0], going(w, army, new Set([strasbourg.cell]))[0]];
    };
    // (Spain's land by Pamplona lay in France's hands for months in 1809 with 33 of its 56 formations standing still, seed 3: the fortress of San Sebastián, some 65 km from it, was the place there, and nobody went to it.)
    expect([sent(null), sent(8000)]).toEqual([[2, 0], [2, 0]]);
  }, 60_000);

  it('has who is on the way to it, before anybody goes to other land that is the first to be won back the next day (ROADMAP R568)', () => {
    const { w } = world([FRA]);
    const f = w.formations.cols;
    const land = brittany(w);
    const army = stand(w, FRA, 30, BORDEAUX);
    stand(w, ENG, 30, BAYONNE);
    plan(w);
    const sent = army.filter((k) => f.moving[k] === 1 && land.has(f.targetCell[k]!));
    expect(sent).toHaveLength(2);
    // (Six Russian divisions landed in Brittany in May 1813, seed 3, and went on to Bordeaux. For two months somebody was sent to Nantes on every other day, and called off again within five to land by Magdeburg, Strasbourg or Amiens, whichever came first; nobody arrived.)
    const other = new Set(lose(w, FRA, TROYES, 2));
    w.tick += 24;
    plan(w);
    expect([going(w, sent, land), going(w, army, land)[0], going(w, army, other)[0]]).toEqual([[2, 0], 2, 1]);
    // As many as are on the way there, no more: one of the two halted, two of the three go to the other land. And two where none is on his way.
    for (const [halted, to] of [[sent.slice(1), 2], [sent, 2]] as const) {
      for (const k of army) if (!sent.includes(k) || halted.includes(k)) f.moving[k] = 0;
      w.tick += 24;
      plan(w);
      expect(going(w, army, other)[0]).toBe(to);
      if (halted.length === 1) expect(going(w, sent.slice(0, 1), land)[0]).toBe(1);
    }
  }, 60_000);

  it('has who stands less than half as far from it as who is on the way, in his stead (ROADMAP R568)', () => {
    const { sim, w } = world([FRA]);
    const f = w.formations.cols;
    const land = brittany(w);
    const army = stand(w, FRA, 30, BORDEAUX);
    stand(w, ENG, 30, BAYONNE);
    plan(w);
    const sent = army.filter((k) => f.moving[k] === 1 && land.has(f.targetCell[k]!));
    expect(sent).toHaveLength(2);
    const start = sim.save();
    /** With one more of France's at a place: whether he goes to Brittany the next day, and how many of the two. */
    const with1 = (at: Place): [he: number, they: number] => {
      sim.load(start);
      const he = stand(w, FRA, 1, at);
      w.tick += 24;
      plan(w);
      return [going(w, he, land)[0], going(w, sent, land)[0]];
    };
    // (Austrians two days short of Tarnopol were called off for a day in July 1813, seed 6, and two went there from Vienna, a month's march, while they stood by it.)
    expect([with1(LAVAL), with1(POITIERS)]).toEqual([[1, 1], [0, 2]]);
  }, 60_000);

  it('has that land back while the others stand before the enemy', () => {
    const { sim, w } = world([FRA]);
    const land = lose(w, FRA, RENNES, 9);
    const army = stand(w, FRA, 30, BORDEAUX);
    stand(w, ENG, 30, BAYONNE);
    const was = gone(w, FRA, land);
    let [days, before] = [0, 0];
    const f = w.formations.cols;
    for (; days < 60 && gone(w, FRA, land) > 0.02 * was; days++) {
      for (let q = 0; q < 4; q++) {
        planArmies(w);
        sim.step(6);
      }
      before = Math.max(before, army.filter((k) => land.includes(Math.floor(f.y[k]!) * W + Math.floor(f.x[k]!))).length);
    }
    // (It lay there for two months and more. Those whose land is theirs again stay a day or two while others take the next.)
    expect([was > 150, days < 45, before > 0, before <= army.length / 5]).toEqual([true, true, true, true]);
    expect(army.filter((k) => w.formations.has(k)).length).toBe(30);
  }, 60_000);

  it('the checker says of a state that it has left such land for sixty days while a tenth of its army stood still', () => {
    const { sim, w } = world([FRA]);
    lose(w, FRA, RENNES, 4);
    const army = stand(w, FRA, 30, BORDEAUX);
    stand(w, ENG, 30, BAYONNE);
    const start = sim.save();
    /** What is said in `days` days of standing there, `change` on each day that it looks. */
    const said = (days: number, change = (_day: number): void => undefined): string[] => {
      sim.load(start);
      const book = new BattleBook(tag1805, '1805');
      const out: string[] = [];
      for (let d = 0; d <= days; d += 10) {
        book.open(w);
        w.tick = 24 * d;
        change(d);
        out.push(...book.check(w, []).filter((x) => x.startsWith('empty')).map((x) => x.replace(/at \d+,\d+ /, '')));
      }
      return out;
    };
    const f = (): World['formations']['cols'] => w.formations.cols;
    expect(said(50)).toEqual([]);
    expect(said(120)).toEqual(['empty: FRA has left land of its own to ENG for 60 days with nobody on it; 30 of its 30 formations stand still']);
    // Somebody of theirs on it; or all but two on the march at one look; or it is France's again for one.
    expect(said(120, (d) => void (d === 30 && stand(w, ENG, 1, RENNES)))).toEqual([]);
    expect(said(80, (d) => army.slice(2).forEach((k) => (f().moving[k] = d === 30 ? 1 : 0)))).toEqual([]);
    expect(said(90, (d) => void (d === 30 && w.wars.end(w.wars.list[0]!)))).toEqual([]);
    expect(said(120, (d) => void (d === 0 && ([w.settings.player, w.playerAi] = [FRA, 0])))).toEqual([]);
    // Three of the thirty come by it at one look: that is a tenth, and all that goes there. Two are too few, and so are three with an enemy as near to them, three that have stood there all the time, or three that go to Lille.
    const come = (count: number, day = 30, to = cellAt(RENNES) + 8 * W) => (d: number) => void (d === day && army.slice(0, count).forEach((k) => ([f().x[k], f().y[k]] = [(to % W) + 0.5, Math.floor(to / W) + 0.5])));
    expect(said(80, come(3))).toEqual([]);
    expect(said(80, come(2))).toHaveLength(1);
    expect(said(80, (d) => (come(3)(d), void (d === 0 && stand(w, ENG, 1, ROCHEFORT))))).toHaveLength(1);
    expect(said(80, come(3, 0))).toHaveLength(1);
    expect(said(80, come(3, 30, cellAt(LILLE)))).toHaveLength(1);
    // Three on the way there are out as well, however far off (Russia's from St Petersburg to the Caucasus, 1812, seed 99, ROADMAP R568); not two, nor who goes to Lille, makes little way or none, or is turned round before every look.
    /** `count` of them, at Clermont, go `on` cells by the next look to where `to` says on the day. */
    const march = (count: number, to: (d: number) => Place | null, on = 6) => (d: number): void => {
      const c = f();
      for (const k of army.slice(0, count)) {
        if (d === 0) [c.x[k], c.y[k]] = [(cellAt(CLERMONT) % W) + 0.5, Math.floor(cellAt(CLERMONT) / W) + 0.5];
        else if (c.moving[k] === 1) {
          const [dx, dy] = [(c.targetCell[k]! % W) + 0.5 - c.x[k]!, Math.floor(c.targetCell[k]! / W) + 0.5 - c.y[k]!];
          [c.x[k], c.y[k]] = [c.x[k]! + (dx * on) / Math.hypot(dx, dy), c.y[k]! + (dy * on) / Math.hypot(dx, dy)];
        }
        const at = to(d);
        c.moving[k] = at ? 1 : 0;
        if (at) c.targetCell[k] = cellAt(at);
      }
    };
    /** For ten days, and in the ten after they halt, twenty cells from Rennes. */
    const once = (to: Place) => (d: number): Place | null => (d <= 10 ? to : null);
    expect(said(60)).toHaveLength(1);
    expect(said(60, march(3, once(RENNES)))).toEqual([]);
    expect(said(70, march(3, once(RENNES)))).toHaveLength(1);
    expect(said(60, march(2, once(RENNES)))).toHaveLength(1);
    expect(said(60, march(3, once(LILLE)))).toHaveLength(1);
    expect(said(60, march(3, once(RENNES), 0))).toHaveLength(1);
    expect(said(60, march(3, once(RENNES), 4))).toHaveLength(1);
    expect(said(60, march(3, (d) => (d % 20 === 0 ? RENNES : STRASBOURG)))).toHaveLength(1);
    // And who is sent on to other such land that he comes nearer to by it as well.
    const both = (then: (d: number) => void) => (d: number): void => (d === 0 && void lose(w, FRA, ROUEN, 4), then(d));
    expect(said(60, both(() => undefined))).toHaveLength(1);
    expect(said(60, both(march(3, (d) => (d === 0 ? ROUEN : d === 10 ? RENNES : null), 8)))).toEqual([]);
    // Nor is land left that an army of theirs stands on the way to, which is more than the tenth that would go: five of theirs at Niort or Poitiers, between Bordeaux and Rennes. Four British divisions are no such
    // army for thirty of France's, nor are five aside of the way, at Limoges, beyond the land, at Cherbourg, or beside who would go and no nearer to it than they, at Thiviers; and with a tenth of France's on another
    // side of them, at Paris, it is left again (ROADMAP R571).
    const between = (count: number, at: Place) => (d: number): void => void (d === 0 && stand(w, ENG, count, at));
    expect([NIORT, POITIERS, LIMOGES, CHERBOURG, THIVIERS].map((at) => said(80, between(5, at)).length)).toEqual([0, 0, 1, 1, 1]);
    expect(said(80, between(4, NIORT))).toHaveLength(1);
    expect(said(80, (d) => (between(5, NIORT)(d), void (d === 0 && stand(w, FRA, 4, PARIS))))).toHaveLength(1);
    expect(said(80, (d) => (between(5, NIORT)(d), void (d === 0 && stand(w, FRA, 3, PARIS))))).toEqual([]);
    // And with no way there over land, the thirty on Corsica, nobody has left it.
    expect(said(80, (d) => void (d === 0 && army.forEach((k) => ([f().x[k], f().y[k]] = [(cellAt(CORSICA) % W) + 0.5, Math.floor(cellAt(CORSICA) / W) + 0.5]))))).toEqual([]);
    // A cell of the coast that is of no province is no such land.
    const { graph } = navOf(w);
    const bare = graph.centre.find((c, a) => a > 0 && c >= 0 && w.cells.owner[c] === FRA && w.cells.province[c] !== a);
    expect(bare).toBeDefined();
    expect(said(120, (d) => void (d === 0 && (w.cells.controller.forEach((n, c) => void (n === ENG && w.cells.owner[c] === FRA && w.setController(c, FRA))), w.setController(bare!, ENG))))).toEqual([]);
  }, 60_000);
});
