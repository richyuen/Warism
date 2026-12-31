import { describe, expect, it } from 'vitest';
import { geometryOf } from '../../src/shared/scenarios';
import { callHome, EVERY } from '../../src/sim/ai/callHome';
import { planArmies } from '../../src/sim/ai/fieldArmies';
import { AiLayer } from '../../src/sim/ai/layers';
import { beginMassing, borderToHold, MASS_DAYS, massStep } from '../../src/sim/ai/massing';
import { cellOf } from '../../src/sim/data/terrain';
import { worksOf } from '../../src/sim/fortresses';
import { piecesOf } from '../../src/sim/nav/pieces';
import { TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { capitalCell } from '../../src/sim/systems/capitals';
import { cellDist, destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import { landingOfDivision } from '../../src/sim/systems/landings';
import { passageOf } from '../../src/sim/systems/movement';
import { applyCommand } from '../../src/sim/tick';
import type { War } from '../../src/sim/wars';
import { navOf, portSeaOf, type World } from '../../src/sim/world';
import { loadAssets, tagsOf } from '../../tools/headless/assets';
import { BattleBook } from '../helpers/battleInvariants';
import { id1805 as id, tag1805 } from '../helpers/risingInvariants';

// ROADMAP R565, ADR-1453: a peace gave France the north of Germany, with small states at peace all about it. The fifty divisions that stood there had no way out; they were counted for the
// front in the Pyrenees and for a border with Austria all the same, and three wars on Austria were given up for want of them. As shut in was Bernadotte's corps in Hanover, which in September
// 1805 marched to the Danube through Hesse-Kassel and Ansbach, both at peace. Ten years by hand: `npx tsx tools/diag/warList.ts --world 1805 --seeds 9 --lines`.

const { w: W, h: H } = geometryOf('1805', 'M');
const [ENG, FRA, PRE, HAB, ESP, RUE, DEN] = [id('ENG'), id('FRA'), id('PRE'), id('HAB'), id('ESP'), id('RUE'), id('DEN')];
type Place = readonly [lon: number, lat: number];
const BERLIN: Place = [13.4, 52.5];
const COLOGNE: Place = [6.9, 50.9];
const STRASBOURG: Place = [7.5, 48.4];
const BAYONNE: Place = [-1.4, 43.5];
const POTSDAM: Place = [13.1, 52.4];
const STRALSUND: Place = [13.1, 54.2];
const UPPSALA: Place = [17.6, 59.9];
const ABO: Place = [22.5, 60.6];
const BURGOS: Place = [-3.7, 42.3];
const LUBECK: Place = [10.7, 53.8];
const COPENHAGEN: Place = [12.4, 55.6];
const KENT: Place = [1.2, 51.2];
const MAGDEBURG: Place = [11.64, 52.13];
const cellAt = ([lon, lat]: Place): number => {
  const [x, y] = cellOf(lon, lat, W, H).map(Math.floor) as [number, number];
  return y * W + x;
};
const xy = (c: number): [number, number] => [c % W, Math.floor(c / W)];
/** How far cell `c` is from the line from Cologne to Berlin, and how far along it, cells. */
const [[AX, AY], [BX, BY]] = [xy(cellAt(COLOGNE)), xy(cellAt(BERLIN))];
const LONG = Math.hypot(BX - AX, BY - AY);
const byRoad = (c: number): [off: number, along: number] => {
  const [x, y] = [(c % W) - AX, Math.floor(c / W) - AY];
  return [Math.abs(x * (BY - AY) - y * (BX - AX)) / LONG, (x * (BX - AX) + y * (BY - AY)) / LONG];
};

/**
 * France at war with Britain alone, in a war of years; its own is the land on the left of the Rhine and, five cells wide, that along the road from Cologne to Berlin and about that town, but for a strip of
 * Prussia's two cells wide at the middle of it, which is at peace with it. Nobody in the field, no AI, no rising.
 */
function world(): { sim: Sim; w: World } {
  const sim = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', 'M'), options: { size: 'M' } });
  const w = sim.world;
  w.risings = null;
  w.settings.aiEnabled = false;
  for (const f of w.formations.ids()) destroyFormation(w, f);
  for (const x of [...w.wars.list]) w.wars.end(x);
  expect(w.warfare!.longWar(w.wars.start([ENG], [FRA], w.tick))).not.toBeNull();
  const { controller } = w.cells;
  const give = (c: number, n: number): void => (w.setOwner(c, n), w.setController(c, n));
  for (let c = 0; c < W * H; c++) {
    if (controller[c] === 0) continue;
    const [off, along] = byRoad(c);
    // (Hanover, which France held then, lies on both sides of that road.)
    if (controller[c] === FRA && along > 3 && Math.floor(c / W) < AY + 12) give(c, PRE);
    if ((off <= 2.5 && along >= 0 && along <= LONG) || Math.hypot((c % W) - BX, Math.floor(c / W) - BY) <= 4) give(c, along > LONG / 2 - 1 && along < LONG / 2 + 1 ? PRE : FRA);
  }
  return { sim, w };
}
/** Nation `n`'s own is the land that `where` says, by column and row. */
function own(w: World, n: number, where: (x: number, y: number, c: number) => boolean): void {
  for (let c = 0; c < W * H; c++) {
    if (w.cells.controller[c] === 0 || !where(c % W, Math.floor(c / W), c)) continue;
    w.setOwner(c, n);
    w.setController(c, n);
  }
}
/** `count` divisions of the line (or `of` another kind) of nation `n` at a place, or a cell. */
function stand(w: World, n: number, count: number, at: Place | number, of = 'line_division'): number[] {
  const t = TEMPLATES_1805.findIndex((q) => q.id === of);
  const c = typeof at === 'number' ? at : cellAt(at);
  return Array.from({ length: count }, () => {
    const f = w.formations.create();
    const k = w.formations.cols;
    [k.nation[f], k.template[f], k.x[f], k.y[f], k.supply[f], k.org[f]] = [n, t, (c % W) + 0.5, Math.floor(c / W) + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
}
const cellOfUnit = (w: World, k: number): number => Math.floor(w.formations.cols.y[k]!) * W + Math.floor(w.formations.cols.x[k]!);
/** Whether a way leads from where formation `k` stands to its nation's capital. */
function hasWay(w: World, k: number): boolean {
  const n = w.formations.cols.nation[k]!;
  const at = piecesOf(navOf(w).grid, navOf(w).graph, passageOf(w, n));
  return at(cellOfUnit(w, k)) === at(capitalCell(w, n));
}
/** Those of `ids` on the way home. */
const going = (w: World, ids: readonly number[]): number[] => ids.filter((k) => w.formations.cols.home[k] === 1 && w.formations.cols.moving[k] === 1);
/** The days on which each nation looks once. */
function look(w: World): void {
  const from = w.tick;
  for (let d = 0; d < EVERY; d++) {
    w.tick = from + 24 * d;
    callHome(w);
  }
  w.tick = from;
}

describe('an army behind the land of states at peace (ROADMAP R565)', () => {
  it('goes home over that land when there is a war to fight there, but for a garrison, and is there at the end of its march', () => {
    const { sim, w } = world();
    const there = stand(w, FRA, 20, BERLIN);
    const home = stand(w, FRA, 30, STRASBOURG);
    expect([there.some((k) => hasWay(w, k)), home.every((k) => hasWay(w, k))]).toEqual([false, true]);
    // Britain has nobody ashore: they stay where they are.
    look(w);
    expect(going(w, there)).toEqual([]);
    stand(w, ENG, 1, BAYONNE);
    look(w);
    const gone = going(w, there);
    expect([gone.length, going(w, home).length]).toEqual([19, 0]);
    // It is asked no more of who stays, nor of who is on the way: they march on by the way they had.
    const ways = gone.map((k) => w.paths.get(k));
    look(w);
    expect(going(w, there)).toEqual(gone);
    expect(gone.filter((k, i) => ways[i] === undefined || w.paths.get(k) !== ways[i])).toEqual([]);
    let over = 0;
    for (let d = 0; d < 40 && going(w, gone).length > 0; d++) {
      sim.step(24);
      if (gone.some((k) => w.cells.controller[cellOfUnit(w, k)] === PRE)) over++;
    }
    expect(over).toBeGreaterThan(0);
    const f = w.formations.cols;
    const men = f.strength[there.find((k) => !gone.includes(k))!]!;
    expect(gone.map((k) => [f.moving[k], f.home[k], hasWay(w, k), f.strength[k]! > 0.95 * men])).toEqual(gone.map(() => [0, 0, true, true]));
  }, 60_000);

  it('stays where it has a war to fight or one is prepared, and where the player commands; and more stay on their own country\'s land', () => {
    const { sim, w } = world();
    const there = stand(w, FRA, 20, BERLIN);
    stand(w, FRA, 60, STRASBOURG);
    const quiet = sim.save();
    stand(w, ENG, 1, BAYONNE);
    const start = sim.save();
    const gone = (change: () => void, from = start): number => {
      sim.load(from);
      change();
      look(w);
      return going(w, there).length;
    };
    const prepares = (n: number, t: number): void => void expect(beginMassing(w, n, t, 0)).toBe(true);
    expect(gone(() => undefined)).toBe(18);
    // An enemy's army on that land, or his land beside it, east of the town: the road home is as open as it was.
    expect(gone(() => void stand(w, ENG, 1, POTSDAM))).toBe(0);
    expect(
      gone(() => {
        for (let c = 0; c < W * H; c++) if (w.cells.controller[c] === FRA && Math.hypot((c % W) - BX, Math.floor(c / W) - BY) <= 4 && c % W > BX + 1) w.setController(c, ENG);
      }),
    ).toBe(0);
    // A war that France prepares: on Prussia, whose land is all about it; on Austria, which calls them home without the British too. One that Prussia prepares on it, once it is told of.
    expect(gone(() => prepares(FRA, PRE))).toBe(0);
    expect([gone(() => undefined, quiet), gone(() => prepares(FRA, HAB), quiet)]).toEqual([0, 18]);
    expect(gone(() => prepares(PRE, FRA))).toBe(18);
    expect(gone(() => (prepares(PRE, FRA), void w.massTold.add(PRE)))).toBe(0);
    // As if it were France's own country.
    expect(gone(() => void w.provinces.core.forEach((n, p) => n !== FRA && (w.provinces.core[p] = FRA)))).toBe(15);
    // The army of who plays France is theirs, but where they leave it to the AI.
    expect(gone(() => void ([w.settings.player, w.playerAi] = [FRA, 0]))).toBe(0);
    expect(gone(() => void ([w.settings.player, w.playerAi] = [FRA, AiLayer.army]))).toBe(18);
    // One alone is the garrison.
    expect(gone(() => there.slice(1).forEach((k) => destroyFormation(w, k)))).toBe(0);
  }, 60_000);

  // R554's checker, seed 1, May 1810: a player had made peace with Britain; since April it was on the Elbe too, where 62 of France's 119 divisions stood, and the war in Spain, its last, called nobody.
  it('goes home for the war against a people in arms alone, as Spain\'s from 1808; not for a rising of its own people, nor for any other war inside what was one realm (ROADMAP R554)', () => {
    const { sim, w } = world();
    for (const x of [...w.wars.list]) w.wars.end(x);
    const there = stand(w, FRA, 20, BERLIN);
    stand(w, FRA, 60, STRASBOURG);
    stand(w, ESP, 1, BURGOS);
    const start = sim.save();
    const gone = (rising?: War['rising']): number => {
      sim.load(start);
      const war = w.wars.start([ESP], [FRA], w.tick);
      war.inner = true; // (Nobody else is called to it: `declareWar`, `alone`.)
      if (rising) war.rising = rising;
      look(w);
      return going(w, there).length;
    };
    const risen = { of: ESP, friends: [], end: 'vassal' as const, lapsed: [] };
    expect([gone({ ...risen, arms: true }), gone(risen), gone()]).toEqual([18, 0, 0]);
  }, 60_000);

  it('Bernadotte\'s corps comes from Göttingen in September 1805, with Barbou\'s brigade left at Hameln; nobody else is called, nor Sweden\'s corps in Pomerania over the Sound', () => {
    const sim = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', 'M'), options: { size: 'M' } });
    const w = sim.world;
    const f = w.formations.cols;
    const apart = w.formations.ids().filter((k) => !w.offLand(k) && navOf(w).grid.component[cellOfUnit(w, k)] === navOf(w).grid.component[capitalCell(w, f.nation[k]!)] && !hasWay(w, k));
    const hanover = apart.filter((k) => f.nation[k] === FRA);
    expect([hanover.length, [...new Set(apart.map((k) => tag1805(f.nation[k]!)))].sort()]).toEqual([4, ['DEN', 'FRA', 'PRE', 'SVE']]);
    const south = hanover.filter((k) => f.y[k]! > cellAt([9.4, 51.9]) / W);
    const called = new Set<number>();
    for (let d = 0; d < 45; d++) {
      sim.step(24);
      if (d < EVERY) for (const k of going(w, apart)) called.add(k);
    }
    expect([...called].sort((a, b) => a - b)).toEqual(south);
    expect(called.size).toBe(3);
    expect([...called].filter((k) => w.formations.has(k)).map((k) => hasWay(w, k))).toEqual([true, true, true]);
  }, 60_000);

  it('nobody is called round the sea: in 1848 France\'s army stays in Algiers; and Prussia\'s two halves have a way through the League\'s states in a war', () => {
    const sim = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'M'), options: { size: 'M' } });
    const w = sim.world;
    const tag = tagsOf('1848');
    const [P, D, F] = ['PRE', 'DEN', 'FRA'].map((t) => w.nations.ids().find((n) => tag(n) === t)!) as [number, number, number];
    const start = sim.save();
    /** By nation, how many are where no way leads home, and how many are called, in a war of `a` on `b`. */
    const called = (a: number, b: number): [away: [string, number][], called: number] => {
      sim.load(start);
      if (a !== b) w.wars.start([a], [b], w.tick);
      const away = new Map<string, number>();
      for (const k of w.formations.ids()) {
        const n = w.formations.cols.nation[k]!;
        const land = navOf(w).grid.component;
        if ([P, D, F].includes(n) && !w.offLand(k) && land[cellOfUnit(w, k)] === land[capitalCell(w, n)] && !hasWay(w, k)) away.set(tag(n), (away.get(tag(n)) ?? 0) + 1);
      }
      look(w);
      return [[...away].sort(), going(w, w.formations.ids()).length];
    };
    expect(called(P, P)).toEqual([[['FRA', 14], ['PRE', 7]], 0]);
    expect(called(P, D)).toEqual([[['FRA', 14]], 0]);
    // The war is at France's border; its army in Africa would have a way by Gibraltar and through Spain.
    expect(called(P, F)).toEqual([[['FRA', 14]], 0]);
  }, 60_000);

  it('is counted for no border and no place that it has no way to: half of the others are enough for a war', () => {
    const { sim, w } = world();
    stand(w, FRA, 20, BERLIN);
    const home = stand(w, FRA, 12, STRASBOURG);
    expect(beginMassing(w, FRA, HAB, 0)).toBe(true);
    expect(borderToHold(w, FRA)!.army).toEqual(new Set(home));
    const start = sim.save();
    /** The days until the war is declared, by the generals of a state in a war of years and by the day's step of one at peace. */
    const days = (peace: boolean): number => {
      sim.load(start);
      if (peace) for (const x of [...w.wars.list]) w.wars.end(x);
      for (let d = 0; d <= MASS_DAYS; d++) {
        massStep(w, w.tick / 24, () => true);
        if (w.wars.atWar(FRA, HAB)) return d;
        for (let q = 0; q < 4; q++) {
          planArmies(w);
          sim.step(6);
        }
      }
      return Infinity;
    };
    expect(days(false)).toBeLessThan(MASS_DAYS / 2);
    expect(days(true)).toBeLessThan(MASS_DAYS / 2);
  }, 60_000);

  it('has a border by itself, which keeps none of those at home, who have no way to it, from a war abroad', () => {
    const { w } = world();
    for (const x of [...w.wars.list]) w.wars.end(x);
    expect(w.warfare!.longWar(w.wars.start([ENG], [FRA, ESP], w.tick))).not.toBeNull();
    // Russia's is the land to the east of the French at Berlin, beside them alone.
    own(w, RUE, (x, y, c) => w.cells.controller[c] !== FRA && x > BX && x < BX + 9 && Math.abs(y - BY) < 5);
    const there = stand(w, FRA, 5, BERLIN);
    const home = stand(w, FRA, 20, BAYONNE);
    stand(w, ENG, 4, BURGOS);
    w.setController(cellAt(BURGOS), ENG);
    const start = w.formations.ids().map((k) => [k, w.formations.cols.x[k]!, w.formations.cols.y[k]!] as const);
    /** How many go into Spain, of those at home. */
    const go = (change = (): void => undefined): number => {
      const f = w.formations.cols;
      for (const [k, x, y] of start) if (w.formations.has(k)) [f.x[k], f.y[k], f.moving[k]] = [x, y, 0];
      w.massing.clear();
      change();
      for (let q = 0; q < 4 && !home.some((k) => f.moving[k] === 1); q++) {
        w.tick = 6 * q;
        planArmies(w);
      }
      return home.filter((k) => f.moving[k] === 1).length;
    };
    const prepared = (): void => (expect(beginMassing(w, RUE, FRA, 0)).toBe(true), void w.massTold.add(RUE));
    const all = go();
    expect(all).toBeGreaterThan(4);
    expect(go(() => (prepared(), expect(borderToHold(w, FRA)!.army).toEqual(new Set(there))))).toBe(all);
    // Of the five there two may leave it for the British on Prussia's land beside them, however many are in a fight in the south.
    const f = w.formations.cols;
    const [ex, ey] = [BX, BY - 6];
    own(w, ENG, (x, y) => Math.abs(x - ex) <= 1 && Math.abs(y - ey) <= 1);
    const british = stand(w, ENG, 3, ey * W + ex);
    go(() => (prepared(), home.slice(0, 6).forEach((k) => (f.engaged[k] = 1))));
    expect(there.filter((k) => f.moving[k] === 1).length).toBe(2);
    british.forEach((k) => destroyFormation(w, k));
    home.forEach((k) => (f.engaged[k] = 0));
    expect(go(() => (there.forEach((k) => destroyFormation(w, k)), prepared(), expect(borderToHold(w, FRA)!.army.size).toBe(0)))).toBe(all);
  }, 60_000);

  it('is booked for no place that it has no way to, though it is the nearest: those farther off go', () => {
    const { w } = world();
    const f = w.formations.cols;
    const there = stand(w, FRA, 20, BERLIN);
    const home = stand(w, FRA, 20, BAYONNE);
    const [cologne] = stand(w, ENG, 2, COLOGNE) as [number, number];
    w.setController(cellAt(COLOGNE), ENG);
    const off = (k: number): number => cellDist(w, f.x[k]!, f.y[k]!, f.x[cologne]!, f.y[cologne]!);
    expect(off(there[0]!)).toBeLessThan(0.6 * off(home[0]!));
    // The hour of the day in which France's generals plan.
    for (let q = 0; q < 4 && ![...there, ...home].some((k) => f.moving[k] === 1); q++) {
      w.tick = 6 * q;
      planArmies(w);
    }
    expect(there.filter((k) => f.moving[k] === 1)).toEqual([]);
    // French of twice the might of the two British.
    expect(home.filter((k) => f.moving[k] === 1).length).toBeGreaterThan(2);
  }, 60_000);

  it('goes by the player\'s order from one of the two lands to the other, and by none onto the land between', () => {
    const { sim, w } = world();
    const [k] = stand(w, FRA, 1, BERLIN) as [number];
    [w.settings.player, w.playerAi] = [FRA, 0];
    const start = sim.save();
    const f = (): World['formations']['cols'] => w.formations.cols;
    /** The order given; whether it goes, and as a march home. */
    const ordered = (c: number, n = FRA): [number, number] => {
      sim.load(start);
      applyCommand(w, { kind: 'moveFormation', id: k, nation: n, x: (c % W) + 0.5, y: Math.floor(c / W) + 0.5 });
      return [f().moving[k]!, f().home[k]!];
    };
    const onRoad = (n: number, from: number, to: number): number => w.cells.controller.findIndex((m, c) => m === n && byRoad(c)[0] < 1 && byRoad(c)[1] > from && byRoad(c)[1] < to);
    const [strip, near] = [onRoad(PRE, LONG / 2 - 1, LONG / 2 + 1), onRoad(FRA, LONG - 7, LONG - 5)];
    expect(Math.min(strip, near)).toBeGreaterThan(0);
    expect(ordered(near)).toEqual([1, 0]);
    expect(ordered(strip)).toEqual([0, 0]);
    expect(ordered(cellAt(STRASBOURG), PRE)).toEqual([0, 0]);
    expect(ordered(cellAt(STRASBOURG))).toEqual([1, 1]);
    for (let d = 0; d < 60 && f().moving[k] === 1; d++) sim.step(24);
    expect([cellOfUnit(w, k), f().home[k]]).toEqual([cellAt(STRASBOURG), 0]);
    // Off the map to the right is no place, though its number is that of a cell of the next row.
    sim.load(start);
    const [sx, sy] = xy(cellAt(STRASBOURG));
    applyCommand(w, { kind: 'moveFormation', id: k, nation: FRA, x: sx + W + 0.5, y: sy - 0.5 });
    expect(f().moving[k]).toBe(0);
    // With Austria's land behind Prussia's: from the one it goes where the player sends it instead, over the other.
    sim.load(start);
    own(w, HAB, (_x, _y, c) => w.cells.controller[c] === PRE && byRoad(c)[0] < 9 && byRoad(c)[1] < LONG / 2);
    const send = (at: Place): void => void applyCommand(w, { kind: 'moveFormation', id: k, nation: FRA, x: xy(cellAt(at))[0] + 0.5, y: xy(cellAt(at))[1] + 0.5 });
    send(STRASBOURG);
    for (let h = 0; h < 24 * 40 && w.cells.controller[cellOfUnit(w, k)] !== PRE; h++) sim.step(1);
    expect(w.cells.controller[cellOfUnit(w, k)]).toBe(PRE);
    send(COLOGNE);
    expect([f().moving[k], f().home[k], f().targetCell[k]]).toEqual([1, 1, cellAt(COLOGNE)]);
  }, 60_000);

  it('leaves the landing it waited for on such an order, and its ships are free; refused, it stays in it', () => {
    const { w } = world();
    // France's is the way from Berlin to the harbour of Stettin too, with troopships there, and Copenhagen, where the way leads over the straits.
    const port = w.ports.findIndex((p) => p.name === 'Stettin');
    const { cell } = w.ports[port]!;
    const [px, py] = xy(cell);
    own(w, FRA, (x, y) => Math.abs((x - BX) * (py - BY) - (y - BY) * (px - BX)) / Math.hypot(px - BX, py - BY) <= 1.5 && y >= py && y <= BY);
    own(w, FRA, (_x, _y, c) => c === cellAt(COPENHAGEN));
    const [k] = stand(w, FRA, 1, BERLIN) as [number];
    const [ship] = stand(w, FRA, 1, portSeaOf(w)[port]!, 'troopship_group') as [number];
    [w.settings.player, w.playerAi] = [FRA, 0];
    const f = w.formations.cols;
    const send = (at: Place): void => void applyCommand(w, { kind: 'moveFormation', id: k, nation: FRA, x: xy(cellAt(at))[0] + 0.5, y: xy(cellAt(at))[1] + 0.5 });
    send(KENT);
    const l = landingOfDivision(w, k)!;
    expect([l.port, l.fleets, f.moving[k], f.home[k], w.playerOrders.has(ship)]).toEqual([port, [ship], 1, 0, true]);
    const to = f.targetCell[k];
    send(COPENHAGEN);
    expect([landingOfDivision(w, k) === l, f.moving[k], f.home[k], f.targetCell[k]]).toEqual([true, 1, 0, to]);
    send(STRASBOURG);
    expect([landingOfDivision(w, k), w.landings.size, f.moving[k], f.home[k], f.targetCell[k], w.playerOrders.has(ship)]).toEqual([undefined, 0, 1, 1, cellAt(STRASBOURG), false]);
  }, 60_000);

  it('halts where a state on its way home goes to war with it and no other way leads there over dry land', () => {
    const { sim, w } = world();
    // France holds Lübeck. Beside it lies Denmark's Holstein, and all else from the North Sea to beyond the Oder is Prussia's: round it leads only the way over the Sound, by Finland and Russia.
    const { province, controller } = w.cells;
    const [lx, ly] = xy(cellAt(LUBECK));
    const danish = new Set(province.filter((_, c) => controller[c] === DEN));
    const band = new Set(province.filter((_, c) => controller[c] !== 0 && Math.abs(Math.floor(c / W) - ly) <= 8 && c % W > lx - 25 && c % W < lx + 45));
    own(w, DEN, (_x, _y, c) => danish.has(province[c]!));
    own(w, PRE, (_x, _y, c) => band.has(province[c]!) && !danish.has(province[c]!));
    own(w, FRA, (_x, _y, c) => province[c] === province[cellAt(LUBECK)]);
    const [k] = stand(w, FRA, 1, LUBECK) as [number];
    [w.settings.player, w.playerAi] = [FRA, 0];
    const f = w.formations.cols;
    applyCommand(w, { kind: 'moveFormation', id: k, nation: FRA, x: xy(cellAt(STRASBOURG))[0] + 0.5, y: xy(cellAt(STRASBOURG))[1] + 0.5 });
    expect([f.moving[k], f.home[k]]).toEqual([1, 1]);
    w.wars.start([PRE], [FRA], w.tick);
    const straits = (): boolean => f.moving[k] === 1 && w.paths.get(k)!.some((c) => w.cells.controller[c] === 0);
    let over = false;
    for (let h = 0; h < 24 * 6; h++) {
      sim.step(1);
      over ||= straits();
    }
    expect([over, f.moving[k], f.home[k], w.cells.controller[cellOfUnit(w, k)]]).toEqual([false, 0, 0, FRA]);
  }, 60_000);

  // R554's checker, seed 2, April 1813: a peace with Russia had sent 112 formations of France's home when Prussia rose, and one of them marched on through Stettin.
  it('overtaken by a war on the new enemy\'s land, it goes on round their fortress; where no way leads round, it halts before it (ROADMAP R554)', () => {
    const { sim, w } = world();
    const [mx, my] = xy(cellAt(MAGDEBURG));
    // (France's nearest land is a strip due west of the town: the road there leads through it.)
    own(w, PRE, (x, y) => Math.abs(x - mx) < 24 && Math.abs(y - my) <= 12);
    own(w, FRA, (x, y) => x > mx - 24 && x <= mx - 9 && Math.abs(y - my) <= 1);
    const fort = w.forts!.of(w).find((x) => x.name === 'Magdeburg')!;
    const works = new Set(worksOf(w, fort));
    const [k] = stand(w, FRA, 1, my * W + mx + 8) as [number];
    const now = (): [moving: number, home: number] => [w.formations.cols.moving[k]!, w.formations.cols.home[k]!];
    const step = (): number => w.formations.cols.pathStep[k]!;
    const next = (): number => w.paths.get(k)?.[step() + 1] ?? -1;
    const ahead = (): number[] => [...(w.paths.get(k) ?? [])].slice(step() + 1).filter((c) => works.has(c));
    // By its own will at the next day's first hour, by the road through the town: there is peace.
    sim.step(24);
    expect([...now(), ahead().length > 0]).toEqual([1, 1, true]);
    while (!works.has(next())) sim.step(1);
    const before = sim.save();
    for (const [hours, wall] of [[0, false], [1, false], [5, false], [0, true]] as const) {
      sim.load(before);
      // In the middle of its step to the works, too, it had peace when it began that.
      sim.step(hours);
      expect([works.has(next()), w.formations.cols.stepFrac[k]! > 0]).toEqual([true, true]);
      w.wars.start([PRE], [FRA], w.tick);
      // Walled in: to either side of the town, and of the road beyond it, all is Britain's, who is at war with it.
      if (wall) own(w, ENG, (x, y) => x <= mx && x > mx - 4 && y !== my && Math.abs(y - my) <= 40);
      let inside = false;
      for (let h = 0; h < 24 * 25 && now()[0] === 1; h++) {
        sim.step(1);
        inside ||= works.has(cellOfUnit(w, k)) || (now()[0] === 1 && works.has(next()));
      }
      expect([hours, wall, inside, ...now(), w.cells.owner[cellOfUnit(w, k)] === (wall ? PRE : FRA)]).toEqual([hours, wall, false, 0, 0, true]);
    }
  }, 60_000);

  it('overtaken by that war within the fortress, it walks out of it and home (on the larger map: here its works are one cell)', () => {
    const sim = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', 'L'), options: { size: 'L' } });
    const w = sim.world;
    const { controller, w: wide, h: high } = w.cells;
    w.risings = null;
    w.settings.aiEnabled = false;
    for (const f of w.formations.ids()) destroyFormation(w, f);
    for (const x of [...w.wars.list]) w.wars.end(x);
    const fort = w.forts!.of(w).find((x) => x.name === 'Magdeburg')!;
    const [mx, my] = [fort.cell % wide, Math.floor(fort.cell / wide)];
    // Prussia's all about the town; France's nearest land a strip due east of it.
    for (let c = 0; c < wide * high; c++) {
      const [x, y] = [(c % wide) - mx, Math.floor(c / wide) - my];
      if (controller[c] === 0 || Math.abs(x) > 40 || Math.abs(y) > 24) continue;
      const n = x > 8 && Math.abs(y) <= 1 ? FRA : PRE;
      w.setOwner(c, n);
      w.setController(c, n);
    }
    const works = new Set(worksOf(w, fort));
    const west = Math.min(...[...works].map((c) => c % wide));
    const at = (k: number): number => Math.floor(w.formations.cols.y[k]!) * wide + Math.floor(w.formations.cols.x[k]!);
    const [k] = stand(w, FRA, 1, BERLIN) as [number];
    const f = w.formations.cols;
    [f.x[k], f.y[k]] = [west + 0.5, my + 0.5];
    expect([works.size > 1, works.has(at(k))]).toEqual([true, true]);
    for (let h = 0; h < 25 && f.moving[k] !== 1; h++) sim.step(1);
    expect([f.moving[k], f.home[k], works.has(at(k)), works.has(w.paths.get(k)![f.pathStep[k]! + 1]!)]).toEqual([1, 1, true, true]);
    w.wars.start([PRE], [FRA], w.tick);
    for (let h = 0; h < 24 * 20 && f.moving[k] === 1; h++) sim.step(1);
    expect([f.moving[k], f.home[k], w.cells.owner[at(k)]]).toEqual([0, 0, FRA]);
  }, 60_000);

  it('the checker says of one that it has stood there for sixty days with a war to fight at home; of none on its way, with an enemy by it, or no more than a quarter', () => {
    const { sim, w } = world();
    const there = stand(w, FRA, 20, BERLIN);
    stand(w, FRA, 20, STRASBOURG);
    const quiet = sim.save();
    const british = stand(w, ENG, 1, BAYONNE);
    const start = sim.save();
    /** What is said in `days` days of standing there, `change` after half of them. */
    const said = (days: number, change = (): void => undefined, from = start): string[] => {
      sim.load(from);
      const book = new BattleBook(tag1805, '1805');
      const out: string[] = [];
      for (let d = 10; d <= days; d += 10) {
        book.open(w);
        w.tick = 24 * d;
        if (d === 30) change();
        out.push(...book.check(w, []).filter((x) => x.startsWith('shut')));
      }
      return out;
    };
    expect(said(50)).toEqual([]);
    expect(said(100)).toEqual(["shut: 20 of the 40 formations of FRA's have stood for 60 days where no way leads to its capital, nor to an enemy"]);
    expect(said(100, undefined, quiet)).toEqual([]);
    expect(said(80, () => destroyFormation(w, british[0]!))).toEqual([]);
    expect(said(80, () => void (w.formations.cols.home[there[0]!] = 1))).toEqual([]);
    expect(said(100, () => void stand(w, ENG, 1, POTSDAM))).toEqual([]);
    expect(said(100, () => there.slice(6).forEach((k) => destroyFormation(w, k)))).toEqual([]);
    expect(said(100, () => void beginMassing(w, FRA, PRE, 0))).toEqual([]);
    // One that Prussia prepares, once it is told of.
    expect(said(100, () => void beginMassing(w, PRE, FRA, 0)).length).toBe(1);
    expect(said(100, () => (beginMassing(w, PRE, FRA, 0), void w.massTold.add(PRE)))).toEqual([]);
    expect(said(100, () => void ([w.settings.player, w.playerAi] = [FRA, 0]))).toEqual([]);
    // Sweden's in Pomerania, with the Russians at war with it in Finland: the way home leads over the Sound.
    const [SVE, RUE] = [id('SVE'), id('RUE')];
    const swedes = (at: Place) => (): void => {
      w.wars.start([RUE], [SVE], w.tick);
      const away = stand(w, SVE, 8, at);
      stand(w, SVE, 8, UPPSALA);
      stand(w, RUE, 1, ABO);
      expect(away.some((k) => hasWay(w, k))).toBe(false);
    };
    expect(said(100, swedes(STRALSUND), quiet)).toEqual([]);
  }, 60_000);
});
