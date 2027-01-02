import { describe, expect, it } from 'vitest';
import fortressesJson from '../../data/scenarios/1848/fortresses.json' with { type: 'json' };
import type { Camera, MapGeometry } from '../../src/render/camera';
import { dotMaxMPerPx, nameMaxMPerPx, priorityOrder, type CityPoint } from '../../src/render/labels/cityLabels';
import { drawSieges, type SiegeMark } from '../../src/render/units/sieges';
import { EventKind } from '../../src/shared/events';
import { filterHistory, NO_FILTER } from '../../src/shared/history';
import { SIEGE_STRIDE } from '../../src/shared/protocol';
import { Terrain } from '../../src/shared/terrain';
import { AiLayer } from '../../src/sim/ai/layers';
import { holderOf, RING_CELLS, shelterOf, WORKS_CELLS, worksAt, worksOf, type Fortress } from '../../src/sim/fortresses';
import { RULES_1848, SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { landingOf } from '../../src/sim/systems/amphibious';
import { cellDist, destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import { orderMove } from '../../src/sim/systems/movement';
import { reviveNation } from '../../src/sim/systems/revival';
import { beforeAll, GUNS_AT, MOUTHS, RAISED_HOURS, siegesNow, spentADay, STEP, STORES, TOLD_HOURS } from '../../src/sim/systems/sieges';
import { frontierOf, frontNeighbours } from '../../src/sim/systems/territory';
import { declareWar, makePeace } from '../../src/sim/systems/war';
import { grantTechs, techMask } from '../../src/sim/tech';
import type { War } from '../../src/sim/wars';
import { navOf, portSeaOf, seaOf, type World } from '../../src/sim/world';
import { historyText } from '../../src/ui/historyText';
import { alertRows, historyRows, tickerRows } from '../../src/worker/historyRows';
import { fortList, siegeSection } from '../../src/worker/sieges';
import { loadAssets } from '../../tools/headless/assets';
import { id1848 as id, tag1848 } from '../helpers/risingInvariants';
import { SiegeBook } from '../helpers/siegeInvariants';

// ROADMAP R528, ADR-1418: the fortress towns of 1848. Nobody takes one in passing: an army sits down before it, and it falls after weeks, or is relieved.

const [HAB, SRD] = [id('HAB'), id('SRD')];
type Size = 'S' | 'M' | 'L' | 'XL';

/** Sardinia at war with Austria, nobody in the field, no AI, no rising, and no peace but one the test makes. */
function war(size: Size = 'M', by = SRD, of = HAB): { sim: Sim; w: World; war: War } {
  const sim = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', size), options: { size } });
  const w = sim.world;
  w.risings = null;
  w.settings.aiEnabled = false;
  for (const f of w.formations.ids()) destroyFormation(w, f);
  const x = declareWar(w, by, of)!;
  // The two alone: whom their bonds called stays out of it.
  for (const s of [0, 1] as const) x.sides[s] = x.sides[s].slice(0, 1);
  w.wars.changed();
  Object.assign(w.warfare!, { peace: { ...w.warfare!.peace, least: 10_000 } });
  return { sim, w, war: x };
}
const fort = (w: World, name: string): Fortress => w.forts!.of(w).find((f) => f.name === name)!;

/** `count` formations of nation `n` on cell `c`, of 8,500 men each unless the template says otherwise. */
function stand(w: World, n: number, count: number, c: number, template = 'line_division'): number[] {
  const t = w.rules!.templates.findIndex((q) => q.id === template);
  return Array.from({ length: count }, () => {
    const f = w.formations.create();
    const k = w.formations.cols;
    [k.nation[f], k.template[f], k.x[f], k.y[f], k.supply[f], k.org[f]] = [n, t, (c % w.cells.w) + 0.5, Math.floor(c / w.cells.w) + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
}
const men = (w: World, ids: readonly number[]): number => ids.reduce((s, f) => s + (w.formations.has(f) ? w.formations.cols.strength[f]! : 0), 0);

/** The land about fortress `f` within `r` cells but its works: `n`'s, plains. */
function ground(w: World, f: Fortress, n: number, r: number): void {
  const x0 = f.cell % w.cells.w;
  const y0 = Math.floor(f.cell / w.cells.w);
  const works = new Set(worksOf(w, f));
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const c = (y0 + dy) * w.cells.w + x0 + dx;
      if (w.cells.terrain[c]! < Terrain.Plains || works.has(c)) continue;
      w.cells.terrain[c] = Terrain.Plains;
      w.setController(c, n);
    }
  }
}
/** Lombardy in Sardinia's hands, from its own border to beyond Mantua, but for the works of the fortresses: an army before Mantua is fed from home. */
function lombardy(w: World): void {
  const f = fort(w, 'Mantua');
  const [x0, y0] = [f.cell % w.cells.w, Math.floor(f.cell / w.cells.w)];
  const { controller } = w.cells;
  for (let c = 0; c < controller.length; c++) {
    const [dx, dy] = [((c % w.cells.w) - x0) / w.sizeScale, (Math.floor(c / w.cells.w) - y0) / w.sizeScale];
    if (controller[c] === HAB && dx > -14 && dx <= 4 && Math.abs(dy) <= 5 && !worksAt(w, c)) w.setController(c, SRD);
  }
}
/** The cell `d` west of fortress `f`. */
const west = (f: Fortress, d: number): number => f.cell - d;

type Row = [kind: number, a: number, b: number, x: number, y: number];
const SIEGE: ReadonlySet<number> = new Set<number>([EventKind.SiegeBegan, EventKind.FortressFell, EventKind.SiegeRaised, EventKind.SiegeToll]);
/** Steps `n` hours, or until `done`; the sieges' events of them, in order, with the hour of each. */
function hours(sim: Sim, n: number, done: () => boolean = () => false, each: (w: World) => void = () => {}): { rows: Row[]; at: number[] } {
  const rows: Row[] = [];
  const at: number[] = [];
  for (let h = 0; h < n && !done(); h++) {
    sim.step(1, (w) => {
      each(w);
      const e = w.out.events;
      for (let i = 0; i < e.length; i += 6) {
        if (!SIEGE.has(e[i + 1]!)) continue;
        rows.push(e.slice(i + 1, i + 6) as Row);
        at.push(w.tick);
      }
      e.length = 0;
      w.out.fires.length = 0;
    });
  }
  return { rows, at };
}
const kinds = (rows: readonly Row[]): number[] => rows.map((r) => r[0]);

/** Mantua besieged by `n` divisions of Sardinia's, with `inside` of Austria's in it. */
function siege(n: number, inside = 0, size: Size = 'M'): { sim: Sim; w: World; war: War; f: Fortress; before: number[]; within: number[] } {
  const x = war(size);
  const f = fort(x.w, 'Mantua');
  lombardy(x.w);
  return { ...x, f, before: stand(x.w, SRD, n, west(f, x.w.atSizeWhole(2))), within: stand(x.w, HAB, inside, f.cell) };
}

/** The cells from which fortress `f` is besieged. */
function ringOf(w: World, f: Fortress): number[] {
  const [r, x0, y0] = [Math.ceil(w.atSize(RING_CELLS)), f.cell % w.cells.w, Math.floor(f.cell / w.cells.w)];
  const all = Array.from({ length: (2 * r + 1) ** 2 }, (_, i) => (y0 - r + Math.floor(i / (2 * r + 1))) * w.cells.w + x0 - r + (i % (2 * r + 1)));
  return all.filter((c) => w.forts!.before(w, c).includes(f));
}
/** Messina, at the size where the strait is some cells wide: Sicily Sardinia's, at war with Naples; `across` the nearest cell of the shore over against it, `here` one before it on its own. */
function messina(): { sim: Sim; w: World; f: Fortress; by: number; across: number; here: number } {
  const by = id('NAP');
  const { sim, w } = war('XL', by, SRD);
  const { component } = navOf(w).grid;
  const f = fort(w, 'Messina');
  for (let c = 0; c < component.length; c++) if (component[c] === component[f.cell]) w.setController(c, SRD);
  const [x0, y0] = [f.cell % w.cells.w, Math.floor(f.cell / w.cells.w)];
  const far = (c: number): number => cellDist(w, (c % w.cells.w) + 0.5, Math.floor(c / w.cells.w) + 0.5, x0 + 0.5, y0 + 0.5);
  let across = -1;
  for (let c = (y0 - 8) * w.cells.w; c < (y0 + 9) * w.cells.w; c++) if (component[c] !== 0 && component[c] !== component[f.cell] && (across < 0 || far(c) < far(across))) across = c;
  expect(far(across)).toBeLessThan(w.atSize(RING_CELLS) / 2);
  const here = ringOf(w, f).find((c) => component[c] === component[f.cell] && far(c) > w.atSize(WORKS_CELLS) + 2 && !worksAt(w, c))!;
  return { sim, w, f, by, across, here };
}

describe('the fortresses of 1848', () => {
  const HELD: Record<string, string> = {
    HAB: 'Mantua Verona Peschiera Legnago Venice Olmütz Theresienstadt Königgrätz Komorn Pest-Buda Peterwardein Arad Temesvár Karlsburg Essegg Munkács Cracow Zara Pola',
    PRE: 'Coblenz Cologne Magdeburg Posen Königsberg Danzig Thorn Graudenz Glatz Neisse Küstrin Stettin Kolberg Stralsund Torgau Wittenberg Erfurt Minden Wesel Saarlouis',
    HED: 'Mainz', LUX: 'Luxembourg', BAV: 'Landau Ingolstadt', BAD: 'Rastatt', WUR: 'Ulm',
    DEN: 'Copenhagen Fredericia Rendsburg', SVE: 'Karlskrona', NRW: 'Fredrikshald',
    RUE: 'Warsaw Novogeorgievsk Ivangorod Zamość Brest-Litovsk Dünaburg Bobruisk Kiev Cronstadt Helsingfors Bender Ismail Sevastopol Alexandropol',
    OTT: 'Silistria Rustchuk Varna Shumla Vidin Nish Scutari Kars Erzurum Acre', HEL: 'Nauplia', ENG: 'Corfu Gibraltar Valletta Portsmouth Plymouth',
    SRD: 'Alessandria Casale Genoa', NAP: 'Gaeta Messina', PAP: 'Ancona Civitavecchia Rome',
    FRA: 'Paris Metz Strasbourg Belfort Verdun Thionville Lille Besançon Lyon Grenoble Toulon Brest Cherbourg Bayonne Perpignan',
    BEL: 'Antwerp Namur', NED: 'Maastricht Den_Helder', ESP: 'Cádiz Badajoz Pamplona San_Sebastián Barcelona Cartagena Ceuta Melilla', PTG: 'Elvas',
  };
  const ruler = new Map(Object.entries(HELD).flatMap(([t, l]) => l.split(' ').map((n) => [n.replace('_', ' '), t] as const)));

  it('each has a source that it was one then, and none is short of two weeks', () => {
    expect(fortressesJson.fortresses.map((f) => f.name).sort()).toEqual([...ruler.keys()].sort());
    const sources = new Set(Object.keys(fortressesJson.sources));
    const used = new Set(fortressesJson.fortresses.map((f) => f.source));
    expect([...used].filter((s) => !sources.has(s))).toEqual([]);
    expect([...sources].filter((s) => !used.has(s))).toEqual([]);
    for (const s of Object.values(fortressesJson.sources)) expect(s).toMatch(/https:\/\//);
    // Half its days is the shortest siege there is: a week and more, for each.
    for (const f of fortressesJson.fortresses) expect(f.holds / 2, f.name).toBeGreaterThan(7);
  });

  it.each(['M', 'L', 'XL'] as const)('stand where they stood, each in the hands of the state that had it, its works on dry land (%s)', (size) => {
    const w = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', size), options: { size } }).world;
    const list = w.forts!.of(w);
    expect(list.filter((f) => tag1848(holderOf(w, f)) !== ruler.get(f.name)).map((f) => `${f.name}: ${tag1848(holderOf(w, f))}`)).toEqual([]);
    expect([...ruler.keys()].filter((n) => !list.some((f) => f.name === n))).toEqual([]);
    for (const f of list) {
      const works = worksOf(w, f);
      expect(works, f.name).toContain(f.cell);
      expect(works.length, f.name).toBeLessThanOrEqual({ M: 1, L: 9, XL: 29 }[size]);
      for (const c of works) expect(worksAt(w, c), f.name).toBe(f);
    }
    // A town that is gone is no fortress any more.
    const mantua = fort(w, 'Mantua');
    expect(mantua.city).toBeGreaterThan(0);
  });

  it.each(['M', 'L', 'XL'] as const)('a town by a border river is on its own bank: each that names whose land it stands on stands there (%s)', (size) => {
    const w = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', size), options: { size } }).world;
    const named = SCENARIO_1848.cities.filter((d) => d.of !== undefined);
    expect(named.length).toBeGreaterThan(30);
    const at = new Map(w.cities.ids().map((c) => [SCENARIO_1848.cities[w.cities.cols.def[c]!]!.name, w.cities.cols.cell[c]!]));
    expect(named.filter((d) => tag1848(w.cells.owner[at.get(d.name)!]!) !== d.of).map((d) => `${d.name}: ${tag1848(w.cells.owner[at.get(d.name)!]!)}, not ${d.of}`)).toEqual([]);
  });

  it('a world without a list of them has none', () => {
    const toy = new Sim({ scenario: 'toy', seed: 7 }).world;
    expect(toy.forts).toBeNull();
  });
});

describe('a fortress in the way', () => {
  it('a march goes round the works, where the straight way led through; one bound for them stops before them', () => {
    const { sim, w } = war('L');
    const f = fort(w, 'Mantua');
    lombardy(w);
    const [a, b] = stand(w, SRD, 2, west(f, 8));
    const c = w.formations.cols;
    const [x0, y0] = [f.cell % w.cells.w, Math.floor(f.cell / w.cells.w)];
    orderMove(w, a!, x0 + 8.5, y0 + 0.5);
    orderMove(w, b!, x0 + 0.5, y0 + 0.5);
    const seen = new Set<number>();
    hours(sim, 24 * 30, () => c.moving[a!] === 0, () => {
      for (const g of [a!, b!]) if (worksAt(w, Math.floor(c.y[g]!) * w.cells.w + Math.floor(c.x[g]!))) seen.add(g);
    });
    expect([c.x[a!]!, c.y[a!]!].map(Math.floor)).toEqual([x0 + 8, y0]);
    expect([...seen]).toEqual([]);
    expect(cellDist(w, c.x[b!]!, c.y[b!]!, x0 + 0.5, y0 + 0.5)).toBeLessThanOrEqual(w.atSize(WORKS_CELLS) + 1.5);
    expect(holderOf(w, f)).toBe(HAB);
  });

  it('and cuts no corner of them', () => {
    const { w } = war('L');
    const f = fort(w, 'Mantua');
    lombardy(w);
    const { w: width } = w.cells;
    const works = new Set(worksOf(w, f));
    const [x0, y0] = [f.cell % width, Math.floor(f.cell / width)];
    let steps = 0;
    const all = Array.from({ length: 81 }, (_, i) => [(i % 9) - 4, Math.floor(i / 9) - 4] as const);
    for (const [dx, dy] of all.filter(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) > 2)) {
      const [g] = stand(w, SRD, 1, (y0 + dy) * width + x0 + dx);
      if (worksAt(w, (y0 + dy) * width + x0 + dx) || worksAt(w, (y0 - dy) * width + x0 - dx) || !orderMove(w, g!, x0 - dx + 0.5, y0 - dy + 0.5)) continue;
      const way = [...w.paths.get(g!)!];
      for (let i = 0; i < way.length - 1; i++) {
        const [a, b] = [way[i]!, way[i + 1]!];
        steps++;
        // The two cells such a step passes between; for a straight one, its own two.
        for (const c of [a, b, Math.floor(a / width) * width + (b % width), Math.floor(b / width) * width + (a % width)]) expect(works.has(c), `${dx},${dy}`).toBe(false);
      }
    }
    expect(steps).toBeGreaterThan(200);
  });

  it('who lands on its works comes ashore beside them, and what he stands on is his; the fortress is its holder\'s still', () => {
    const { sim, w } = war('L');
    const f = fort(w, 'Venice');
    const { water } = landingOf(w, f.cell)!;
    const [ship] = stand(w, SRD, 1, water, 'troopship_group');
    const [g] = stand(w, SRD, 1, water, 'line_brigade');
    w.embarked.set(g!, { fleet: ship!, water, land: f.cell, target: f.cell });
    hours(sim, 1);
    const c = w.formations.cols;
    const at = Math.floor(c.y[g!]!) * w.cells.w + Math.floor(c.x[g!]!);
    expect(w.embarked.has(g!)).toBe(false);
    expect(worksAt(w, at)).toBeUndefined();
    expect(w.cells.controller[at]).toBe(SRD);
    expect(holderOf(w, f)).toBe(HAB);
    expect(worksOf(w, f).every((k) => w.cells.controller[k] === HAB)).toBe(true);
  });

  it('no army that stands before it turns its works, however strong; the land about them turns', () => {
    const { sim, w } = war('L');
    const f = fort(w, 'Mantua');
    lombardy(w);
    ground(w, f, HAB, 3);
    const works = worksOf(w, f);
    expect(works).toHaveLength(9);
    stand(w, SRD, 1, west(f, 4));
    // Too few to besiege it.
    f.garrison = 40_000;
    hours(sim, 24 * 5);
    expect(worksOf(w, f)).toEqual(works);
    expect(w.cells.controller[west(f, 2)]).toBe(SRD);
    expect(w.cells.controller[west(f, 3)]).toBe(SRD);
  });

  it('its works, and who stands before them, are on its own side of a strait: nobody besieges Messina from Reggio; one in the sea by itself is besieged from the nearest shore (ROADMAP R543)', () => {
    const { sim, w, f, by, across, here } = messina();
    const { component } = navOf(w).grid;
    const alone = w.forts!.of(w).filter((f) => f.reach.some((c) => component[c] !== component[f.cell]));
    expect(alone.map((f) => f.name).sort()).toEqual(['Cronstadt', 'Gibraltar']);
    for (const x of alone) expect(ringOf(w, x).filter((c) => component[c] !== component[x.cell]).length).toBeGreaterThan(50);

    expect(new Set(ringOf(w, f).map((c) => component[c]))).toEqual(new Set([component[f.cell]]));
    // Naples has five divisions on the shore across, the nearest cell of it, and then on this one.
    stand(w, by, 5, across);
    hours(sim, 24 * 3);
    expect(w.sieges).toEqual([]);
    stand(w, by, 5, here);
    hours(sim, 24);
    expect(w.sieges).toMatchObject([{ fort: f.id, of: SRD, by }]);
  }, 60_000);

  it('who is in it, of its holder\'s side, is in no fight and is fed; an enemy there is not', () => {
    const { sim, w } = war();
    const f = fort(w, 'Mantua');
    ground(w, f, SRD, 8);
    const [g] = stand(w, HAB, 1, f.cell);
    const foe = stand(w, SRD, 5, west(f, 1));
    // Beside the fortress, not in it: the same division fights.
    const [other] = stand(w, HAB, 1, west(f, 2));
    expect(shelterOf(w, g!)).toBe(f);
    expect(shelterOf(w, other!)).toBeUndefined();
    expect(shelterOf(w, foe[0]!)).toBeUndefined();
    const c = w.formations.cols;
    const was = men(w, [g!]);
    hours(sim, 48);
    expect(men(w, [g!])).toBe(was);
    expect(c.engaged[g!]).toBe(0);
    expect(c.supply[g!]).toBeGreaterThan(0.99);
    expect(men(w, [other!])).toBeLessThan(was);
  });
});

describe('a siege', () => {
  it('runs out by the guns: in its days with three times as many before it as in it, in more with fewer, and never with no more', () => {
    const f = { holds: 90, garrison: 8000 };
    expect(spentADay(f, GUNS_AT * 8000, 8000, true)).toBeCloseTo(1 / 90);
    expect(spentADay(f, 10 * GUNS_AT * 8000, 8000, true)).toBeCloseTo(1 / 90);
    expect(spentADay(f, 2 * 8000, 8000, true)).toBeCloseTo(1 / 180);
    expect(spentADay(f, 8000, 8000, true)).toBe(0);
  });

  it('or by hunger, where no ship comes: in STORES times its days for its garrison alone, the sooner the more are in it, in half its days at the least', () => {
    const f = { holds: 90, garrison: 8000 };
    expect(spentADay(f, 8000, 8000, false)).toBeCloseTo(1 / (STORES * 90));
    expect(spentADay(f, 40_000, 8000 * (1 + MOUTHS), false)).toBeCloseTo(2 / (STORES * 90));
    expect(spentADay(f, 400_000, 8000 * (1 + 30 * MOUTHS), false)).toBeCloseTo(2 / 90);
    expect(spentADay(f, 400_000, 400_000, true)).toBe(0);
  });

  it.each(['M', 'L'] as const)('begins with as many before it as in it, is told of after three days, and ends in its fall: the works are the besieger\'s, and who was in them is no more (%s)', (size) => {
    const { sim, w, f, within, war: x } = siege(6, 1, size);
    const works = worksOf(w, f);
    const inside = f.garrison + men(w, within);
    const from = w.tick;
    const { rows, at } = hours(sim, 24 * 200, () => holderOf(w, f) === SRD);
    expect(kinds(rows)).toEqual([EventKind.SiegeBegan, EventKind.SiegeToll, EventKind.FortressFell, EventKind.SiegeToll]);
    expect(at[0]! - from).toBeGreaterThanOrEqual(TOLD_HOURS);
    expect(at[0]! - from).toBeLessThanOrEqual(TOLD_HOURS + 2 * STEP);
    for (const r of [rows[0]!, rows[2]!]) expect(r.slice(1, 3)).toEqual([f.id, SRD]);
    expect(cellDist(w, rows[2]![3], rows[2]![4], (f.cell % w.cells.w) + 0.5, Math.floor(f.cell / w.cells.w) + 0.5)).toBeLessThan(0.1);
    // Six divisions against a garrison and one: three to one and more, so in its days.
    const days = (at[2]! - from) / 24;
    expect(days).toBeGreaterThan(f.holds * 0.9);
    expect(days).toBeLessThan(f.holds * 1.1);
    expect(rows[3]!.slice(1, 3)).toEqual([HAB, SRD]);
    expect(rows[3]![3]).toBeCloseTo(days, -0.5);
    expect(rows[3]![4]).toBeCloseTo(inside, 0);
    for (const c of works) expect(w.cells.controller[c]).toBe(SRD);
    for (const g of within) expect(w.formations.has(g)).toBe(false);
    expect(w.sieges).toEqual([]);
    // All of Austria's army that there is: it weighs in the war as an army beaten in a battle.
    expect(x.routs![1]).toBeCloseTo(1, 1);
  });

  it('with the guns of the century\'s inventions before it it is over in that much less time, and the days told of it are those (ROADMAP R559)', () => {
    const known = (...ids: string[]): number[] => ids.map((t) => RULES_1848.techs.findIndex((q) => q.id === t));
    const over = (...ids: string[]): { told: number; took: number } => {
      const { sim, w, f } = siege(6);
      grantTechs(w, SRD, techMask(known(...ids)));
      hours(sim, 48, () => w.sieges.length > 0);
      const { left } = siegesNow(w)[0]!;
      const { since } = w.sieges[0]!;
      hours(sim, 24 * 200, () => holderOf(w, f) === SRD);
      return { told: left, took: (w.tick - 1 - since) / 24 };
    };
    const faster = (t: string): number => 1 + RULES_1848.techs[known(t)[0]!]!.siege!;
    const [smooth, rifled, steel] = [over(), over('rifled_guns'), over('rifled_guns', 'steel_guns')];
    expect(smooth.took / rifled.took).toBeCloseTo(faster('rifled_guns'), 1);
    expect(rifled.took / steel.took).toBeCloseTo(faster('steel_guns'), 1);
    for (const x of [smooth, rifled, steel]) expect(Math.abs(x.told - x.took)).toBeLessThan(0.5);
    // And none is over in less than half its days (the first rule of a siege, next).
    expect(faster('rifled_guns') * faster('steel_guns')).toBeLessThan(2);
  });

  it('its first look but begins it, so that none is shorter than half its days; who falls so leaves the land behind it on the front', () => {
    const { sim, w, f, before, within } = siege(45, 12);
    // So many eat of its stores that they last a quarter as long: half its days.
    expect(spentADay(f, men(w, before), f.garrison + men(w, within), false)).toBeCloseTo(2 / f.holds, 8);
    hours(sim, 48, () => w.sieges.length > 0);
    const { since } = w.sieges[0]!;
    expect([w.sieges[0]!.spent, since]).toEqual([0, w.tick - 1]);
    hours(sim, STEP);
    expect(w.sieges[0]!.spent).toBeCloseTo((2 * STEP) / 24 / f.holds, 8);
    hours(sim, 24 * 100, () => holderOf(w, f) === SRD);
    expect((w.tick - 1 - since) / 24).toBeCloseTo(f.holds / 2, 0);
    // The list of the front's cells is what the land says, as one made anew.
    const kept = [...frontierOf(w)].sort((a, b) => a - b);
    w.frontier = null;
    expect(kept).toEqual([...frontierOf(w)].sort((a, b) => a - b));
  });

  it('counts who marches on it, or can go no further for it, and nobody who marches past; and an army stands before the nearest alone', () => {
    const { w, f, before } = siege(4);
    const there = (): number => beforeAll(w).get(f)?.men ?? 0;
    const all = there();
    expect(all).toBeCloseTo(men(w, before), 0);
    const [x0, y0] = [f.cell % w.cells.w, Math.floor(f.cell / w.cells.w)];
    for (const g of before) orderMove(w, g, x0 + 0.5, y0 + 0.5);
    expect(there()).toBeCloseTo(all, 0);
    for (const g of before) orderMove(w, g, x0 - 10 + 0.5, y0 + 0.5);
    expect(there()).toBe(0);
    // Bound for the land beyond it, by a way that leads through: its next step is into the works.
    for (const g of before) {
      orderMove(w, g, x0 + 3.5, y0 + 0.5);
      w.paths.set(g, Int32Array.from([f.cell - 1, f.cell, f.cell + 1]));
    }
    expect(there()).toBeCloseTo(all, 0);
    // Between two of them: before the nearer.
    const verona = fort(w, 'Verona');
    const both = Array.from({ length: w.cells.controller.length }, (_, c) => c).filter((c) => w.forts!.before(w, c).includes(f) && w.forts!.before(w, c).includes(verona) && !worksAt(w, c));
    const far = (c: number, x: Fortress): number => cellDist(w, (c % w.cells.w) + 0.5, Math.floor(c / w.cells.w) + 0.5, (x.cell % w.cells.w) + 0.5, Math.floor(x.cell / w.cells.w) + 0.5);
    const at = both.find((c) => far(c, verona) < far(c, f))!;
    expect(at).toBeDefined();
    for (const g of before) destroyFormation(w, g);
    const [g] = stand(w, SRD, 1, at);
    const nearest = w.forts!.before(w, at).toSorted((a, b) => far(at, a) - far(at, b))[0]!;
    expect([...beforeAll(w)].filter(([, b]) => b.men > 0).map(([x, b]) => [x.name, Math.round(b.men)])).toEqual([[nearest.name, Math.round(men(w, [g!]))]]);
  });

  it('whose leader goes out of the war is led by who else is before it, from where it was; with nobody there it is over', () => {
    const { sim, w, war: x, f } = siege(5);
    const FRA = id('FRA');
    x.sides[0].push(FRA);
    w.wars.changed();
    // On France's ground: whose nation is out of the war goes home from another's.
    for (let c = 0; c < w.cells.controller.length; c++) if (w.cells.controller[c] === SRD && w.cells.owner[c] === HAB) w.setController(c, FRA);
    const french = stand(w, FRA, 3, west(f, 2));
    hours(sim, 24 * 10);
    expect(w.sieges[0]).toMatchObject({ by: SRD, told: true });
    const { spent, since } = w.sieges[0]!;
    x.sides[0].splice(0, 1);
    w.wars.changed();
    expect(kinds(hours(sim, STEP + 1).rows)).toEqual([]);
    expect(w.sieges[0]).toMatchObject({ by: FRA, since });
    expect(w.sieges[0]!.spent).toBeGreaterThan(spent);
    // And France out of it, with Sardinia in it again and nobody there.
    for (const g of french) destroyFormation(w, g);
    x.sides[0].splice(0, 1, SRD);
    w.wars.changed();
    expect(kinds(hours(sim, STEP + 1).rows)).toEqual([]);
    expect(w.sieges).toEqual([]);
  });

  it('too few before it, and the work rests and is made good; after three days of that it is raised, and told so if it was told of', () => {
    const { sim, w, f, before } = siege(5);
    hours(sim, 24 * 20);
    const [s] = w.sieges;
    const at = s!.spent;
    expect(at).toBeGreaterThan(0.15);
    // All but one go away.
    for (const g of before.slice(1)) destroyFormation(w, g);
    expect(men(w, before)).toBeLessThan(f.garrison * 1.1);
    f.garrison = 10_000;
    const { rows } = hours(sim, RAISED_HOURS - STEP);
    expect(rows).toEqual([]);
    expect(w.sieges[0]!.spent).toBeLessThan(at);
    expect(siegesNow(w)[0]!.left).toBe(-1);
    const end = hours(sim, 3 * STEP).rows;
    expect(kinds(end)).toEqual([EventKind.SiegeRaised, EventKind.SiegeToll]);
    expect(end[1]!.slice(1, 3)).toEqual([HAB, SRD]);
    expect(w.sieges).toEqual([]);
    expect(holderOf(w, f)).toBe(HAB);
    // One of two days that nobody was told of ends as quietly.
    const again = stand(w, SRD, 5, west(f, 2));
    hours(sim, 48);
    expect(w.sieges).toHaveLength(1);
    for (const g of again) destroyFormation(w, g);
    expect(hours(sim, RAISED_HOURS + 2 * STEP).rows).toEqual([]);
    expect(w.sieges).toEqual([]);
  });

  it('is something done in its war at each look with enough before it, and not with fewer (ROADMAP R544)', () => {
    const { sim, w, war: x, before } = siege(6);
    hours(sim, 24 + 2 * STEP + 1);
    expect([x.stirred, w.sieges[0]!.last]).toEqual([24 + 2 * STEP, 24 + 2 * STEP]);
    for (const f of before) destroyFormation(w, f);
    hours(sim, STEP);
    expect(w.sieges).toHaveLength(1);
    expect(x.stirred).toBe(24 + 2 * STEP);
  });

  it('a port that ships feed is not worn down by as many as are in it, and that is said of it; with the sea shut it is, and with more before it', () => {
    const { sim, w } = war('L');
    const f = fort(w, 'Venice');
    ground(w, f, SRD, 4);
    const at = [...w.cells.controller.keys()].find((c) => w.cells.terrain[c] === Terrain.Plains && w.cells.controller[c] === SRD && w.forts!.before(w, c).includes(f))!;
    const before = stand(w, SRD, 1, at);
    hours(sim, 48);
    const now = (garrison: number): number => {
      f.garrison = garrison;
      return siegesNow(w)[0]!.left;
    };
    const all = men(w, before);
    expect([now(all + 1), now(all)]).toEqual([-1, -2]);
    expect(now(all / 2)).toBeGreaterThan(f.holds);
    // An enemy's fleet before its port: hunger alone runs it out.
    const water = portSeaOf(w);
    w.ports.forEach((p, i) => void (worksAt(w, p.cell) === f && (w.seaControl!.holder[seaOf(w).zoneOf[water[i]!]!] = SRD)));
    expect(now(all)).toBeCloseTo(STORES * f.holds * (1 - w.sieges[0]!.spent), 6);
  });

  it('is of who has the most men before it; ends with the war, told by the peace alone; and with it falls no town', () => {
    const { sim, w, war: x, f } = siege(5);
    hours(sim, 24 * 10);
    expect(w.sieges[0]).toMatchObject({ fort: f.id, of: HAB, by: SRD, told: true });
    makePeace(w, x);
    const { rows } = hours(sim, 24);
    expect(rows).toEqual([]);
    expect(w.sieges).toEqual([]);
    expect(holderOf(w, f)).toBe(HAB);
  });

  it('a larger army sits down before it though one that is sheltered in it presses the land about', () => {
    const { sim, w } = war('L');
    const f = fort(w, 'Mantua');
    ground(w, f, HAB, 14);
    stand(w, HAB, 3, f.cell);
    const army = stand(w, SRD, 12, west(f, 12));
    const c = w.formations.cols;
    for (const g of army) orderMove(w, g, (f.cell % w.cells.w) + 0.5, Math.floor(f.cell / w.cells.w) + 0.5);
    hours(sim, 24 * 40, () => w.sieges.length > 0);
    expect(w.sieges).toHaveLength(1);
    hours(sim, 24 * 5);
    for (const g of army) expect(cellDist(w, c.x[g]!, c.y[g]!, (f.cell % w.cells.w) + 0.5, Math.floor(f.cell / w.cells.w) + 0.5)).toBeLessThanOrEqual(w.atSize(RING_CELLS));
  });

  it('saved in the middle of it, it goes on as it would have', () => {
    const { sim, w, f } = siege(6, 1);
    hours(sim, 24 * 30);
    expect(w.sieges).toHaveLength(1);
    const again = war().sim;
    again.load(sim.save());
    again.world.risings = null;
    expect(again.world.sieges).toEqual(w.sieges);
    expect(again.hash()).toBe(sim.hash());
    const [a, b] = [hours(sim, 24 * 90), hours(again, 24 * 90)];
    expect(kinds(a.rows)).toContain(EventKind.FortressFell);
    expect(b).toEqual(a);
    expect(again.hash()).toBe(sim.hash());
    expect(holderOf(again.world, fort(again.world, f.name))).toBe(SRD);
  });
});

describe('the generals and a fortress', () => {
  /** Sardinia's army under its generals, or Austria's, before Mantua; the three fortresses beside it are Sardinia's. */
  function campaign(n = SRD): { sim: Sim; w: World; f: Fortress; at: (dx: number) => number } {
    const { sim, w } = war();
    const f = fort(w, 'Mantua');
    lombardy(w);
    for (const name of ['Verona', 'Peschiera', 'Legnago']) for (const c of worksOf(w, fort(w, name))) w.setController(c, SRD);
    generals(sim, n);
    return { sim, w, f, at: (dx) => f.cell + dx };
  }
  /** The generals of `n` at work, and nobody else's. */
  function generals(sim: Sim, n: number): void {
    const w = sim.world;
    w.settings.aiEnabled = true;
    for (let k = 1; k < w.nations.highWater; k++) if (k !== n && w.nations.has(k)) w.nations.cols.aiOff[k] = 1;
    sim.command({ kind: 'setPlayer', nation: n });
    sim.command({ kind: 'setPlayerAi', layers: AiLayer.army });
  }
  const near = (w: World, f: Fortress, ids: readonly number[]): number[] => {
    const c = w.formations.cols;
    return ids.filter((g) => w.formations.has(g) && cellDist(w, c.x[g]!, c.y[g]!, (f.cell % w.cells.w) + 0.5, Math.floor(f.cell / w.cells.w) + 0.5) <= RING_CELLS);
  };

  it('go for one in land their nation wants, with as many as besiege it; those stay until it falls, though an enemy shows himself elsewhere', () => {
    const { sim, w, f, at } = campaign();
    const army = stand(w, SRD, 8, at(-6));
    hours(sim, 24 * 40, () => w.sieges.length > 0);
    expect(w.sieges).toMatchObject([{ fort: f.id, of: HAB, by: SRD }]);
    hours(sim, 24 * 5);
    expect(men(w, near(w, f, army))).toBeGreaterThanOrEqual(GUNS_AT * f.garrison);
    // Four of Austria's come down the Adige, eleven cells to the north: what is not needed here goes to them.
    stand(w, HAB, 4, at(2) - 11 * w.cells.w);
    for (let d = 0; d < 20; d++) {
      hours(sim, 24);
      expect(w.sieges[0]!.last).toBeGreaterThan(w.tick - 2 * STEP);
    }
    expect(army.length - near(w, f, army).length).toBeGreaterThan(1);
    hours(sim, 24 * 100, () => holderOf(w, f) === SRD);
    expect(holderOf(w, f)).toBe(SRD);
  }, 60_000);

  it('but let go of it when an army as strong as theirs comes to relieve it', () => {
    const { sim, w, f, at } = campaign();
    const army = stand(w, SRD, 5, at(-3));
    hours(sim, 24 * 40, () => w.sieges.length > 0);
    hours(sim, 24 * 5);
    expect(w.sieges).toHaveLength(1);
    const relief = stand(w, HAB, 14, at(6));
    for (const g of relief) orderMove(w, g, (f.cell % w.cells.w) + 0.5, Math.floor(f.cell / w.cells.w) + 0.5);
    const { rows } = hours(sim, 24 * 30, () => w.sieges.length === 0);
    expect(kinds(rows)).toContain(EventKind.SiegeRaised);
    expect(near(w, f, army)).toEqual([]);
    expect(holderOf(w, f)).toBe(HAB);
  }, 60_000);

  it('who is shut up in one stays in it, whatever there is to do outside; with nobody before it he goes', () => {
    for (const besieged of [true, false]) {
      const { sim, w, f, at } = campaign(HAB);
      const [g] = stand(w, HAB, 1, f.cell);
      stand(w, HAB, 2, at(4));
      if (besieged) stand(w, SRD, 6, at(-2));
      // A brigade of Sardinia's on Austria's land.
      stand(w, SRD, 1, at(9), 'line_brigade');
      w.setController(at(9), SRD);
      // The generals have the news of a siege the day after it began.
      w.settings.aiEnabled = false;
      hours(sim, 24);
      w.settings.aiEnabled = true;
      let left = false;
      hours(sim, 24 * 15, () => left, () => (left ||= !w.formations.has(g!) || shelterOf(w, g!) !== f));
      expect(left).toBe(!besieged);
      expect(w.sieges.some((s) => s.fort === f.id)).toBe(besieged);
    }
  }, 60_000);

  it('a ruler goes for those in the land that rose from it, and not for the seat of who rose alone', () => {
    const { sim, w } = war();
    const HUN = id('HUN');
    expect(reviveNation(w, HUN, Array.from({ length: w.provinces.count }, (_, p) => p).filter((p) => w.provinces.core[p] === HUN), false)).toBe(true);
    const x = declareWar(w, HAB, HUN)!;
    for (const s of [0, 1] as const) x.sides[s] = x.sides[s].slice(0, 1);
    w.wars.changed();
    x.rising = { of: HUN, friends: [], end: 'land', lapsed: [] };
    const risen = ['Pest-Buda', 'Komorn', 'Peterwardein', 'Munkács', 'Temesvár', 'Arad'].map((x) => fort(w, x));
    for (const x of risen) expect(holderOf(w, x), x.name).toBe(HUN);
    generals(sim, HAB);
    stand(w, HAB, 16, fort(w, 'Olmütz').cell + 2 * w.cells.w);
    const begun = new Set<number>();
    hours(sim, 24 * 90, () => false, () => {
      for (const s of w.sieges) begun.add(s.fort);
    });
    expect([...begun].filter((x) => risen.some((r) => r.id === x)).length).toBeGreaterThanOrEqual(3);
  }, 60_000);
});

describe('the news of a siege', () => {
  const nation = (n: number): string => `nation.${tag1848(n)}`;

  it('is a line as it begins and one as the fortress falls: which, whose, by whom, the days and the men; an alert of both sides, in the ticker, and of either\'s wars', () => {
    const { sim, w, f } = siege(6);
    hours(sim, 24 * 200, () => holderOf(w, f) === SRD);
    const rows = historyRows(w, nation, () => '');
    const told = rows.filter((r) => SIEGE.has(r.kind));
    expect(told.map(historyText)).toEqual([
      'Sardinia laid siege to Mantua, held by 8,000 men',
      expect.stringMatching(/^Mantua fell to Sardinia after a siege of \d+ days: 8,000 men laid down their arms$/),
    ]);
    for (const n of [HAB, SRD]) {
      for (const r of told) expect(filterHistory(rows, { ...NO_FILTER, mine: n }, w.startDay)).toContain(r);
      expect(alertRows(w, 0, n, nation).filter((r) => SIEGE.has(r.kind)).map(historyText)).toEqual(told.map(historyText));
    }
    expect(alertRows(w, 0, id('FRA'), nation)).toEqual([]);
    expect(tickerRows(w, nation).filter((r) => SIEGE.has(r.kind)).map(historyText)).toContain(historyText(told[1]!));
  });

  it('is a line as it is raised', () => {
    const { sim, w, before } = siege(6);
    hours(sim, 24 * 10);
    for (const g of before) destroyFormation(w, g);
    hours(sim, RAISED_HOURS + 2 * STEP);
    expect(historyRows(w, nation, () => '').filter((r) => r.kind === EventKind.SiegeRaised).map(historyText)).toEqual([expect.stringMatching(/^Sardinia gave up the siege of Mantua after 1\d days$/)]);
  });
});

describe('the checker of the sieges, red with each rule out', () => {
  /** What the checker says of a siege of Mantua to its fall and a day more, `each` after an hour's step, before the checker reads it. */
  const said = (each: (w: World, f: Fortress, within: number[]) => void = () => {}, prepare: (w: World, f: Fortress) => void = () => {}): string[] => {
    const { sim, w, f, within } = siege(9, 1);
    prepare(w, f);
    const book = new SiegeBook(tag1848);
    const out = new Set<string>();
    book.open(w);
    let after = 0;
    sim.step(24 * 100, (x) => {
      if (holderOf(w, f) === SRD) after++;
      if (after > 24) return;
      each(x, f, within);
      for (const l of book.check(x, x.out.events)) out.add(l.split(':')[0]!);
      x.out.events.length = 0;
      x.out.fires.length = 0;
      book.open(x);
    });
    expect(holderOf(w, f)).toBe(SRD);
    return [...out].sort();
  };
  const without = (w: World, kind: number): void => {
    const e = w.out.events;
    const kept: number[] = [];
    for (let i = 0; i < e.length; i += 6) if (e[i + 1] !== kind) kept.push(...e.slice(i, i + 6));
    e.length = 0;
    for (const x of kept) e.push(x);
  };

  it('a siege by the rules has nothing said of it', () => {
    expect(said()).toEqual([]);
  });
  it('a fortress that falls in a tenth of its days, or changes hands with no fall', () => {
    expect(said(() => {}, (_, f) => void (f.holds = 9))).toEqual(['quick']);
    expect(said((x) => without(x, EventKind.FortressFell))).toEqual(['taken', 'told']);
  });
  it('a fall with no word of whose it was; a siege told of twice', () => {
    expect(said((x) => without(x, EventKind.SiegeToll))).toEqual(['told']);
    let once = false;
    expect(said((x, f) => {
      if (once || x.sieges[0]?.told !== true || x.tick % 24 !== 0) return;
      once = true;
      x.out.emit(x.tick, EventKind.SiegeBegan, f.id, SRD, 0, 0);
      x.out.emit(x.tick, EventKind.SiegeToll, HAB, SRD, 5, 8000);
    })).toEqual(['told']);
  });
  it('who is in it fights, or an enemy stands in it; a siege that goes on with nobody there', () => {
    expect(said((x, _, within) => within.forEach((g) => x.formations.has(g) && (x.formations.cols.engaged[g] = 1)))).toEqual(['fight']);
    let sent = false;
    expect(said((x, f) => {
      if (sent || x.tick % 48 !== 0) return;
      sent = true;
      stand(x, SRD, 1, f.cell);
    })).toEqual(['inside']);
    expect(said((x) => x.sieges.forEach((s) => (s.last = x.tick - RAISED_HOURS - 7)))).toEqual(['whose']);
  });
  /** The checker's lines of `n` hours, `each` after an hour's step, before the checker reads it. */
  const lines = (sim: Sim, n: number, each: (w: World) => void): string[] => {
    const book = new SiegeBook(tag1848);
    const out: string[] = [];
    book.open(sim.world);
    sim.step(n, (x) => {
      each(x);
      out.push(...book.check(x, x.out.events));
      x.out.events.length = 0;
      x.out.fires.length = 0;
      book.open(x);
    });
    return out;
  };
  it('one told of that is raised, and nobody is told; not one whose fortress a peace gave to another between two counts of it', () => {
    /** What is said of a siege of Mantua to the tenth day after it was told of, `then` once in the second hour after a count of that day. */
    const ends = (then: (w: World, f: Fortress, before: readonly number[]) => void, each: (w: World) => void = () => {}): string[] => {
      const { sim, w, f, before } = siege(9, 1);
      let on = -1;
      const out = lines(sim, TOLD_HOURS + 24 * 10, (x) => {
        if (on < 0 && x.sieges[0]?.told === true && x.tick % STEP === 2) then(x, f, ((on = x.tick), before));
        each(x);
      });
      expect(on).toBeGreaterThan(0);
      expect(w.sieges.filter((x) => x.fort === f.id)).toEqual([]);
      return out;
    };
    const raised = (w: World, _: Fortress, before: readonly number[]): void => before.forEach((g) => destroyFormation(w, g));
    expect(ends(raised)).toEqual([]);
    expect(ends(raised, (w) => (without(w, EventKind.SiegeRaised), w.sieges.length === 0 && without(w, EventKind.SiegeToll)))).toEqual(['told: the siege of Mantua is over, and nobody was told']);
    const given = (peace: boolean) => (w: World, f: Fortress): void => {
      for (const c of worksOf(w, f)) {
        w.setOwner(c, id('MOD'));
        w.setController(c, id('MOD'));
      }
      if (peace) w.out.emit(w.tick, EventKind.PeaceSigned, id('MOD'), HAB, NaN, NaN);
    };
    expect(ends(given(true))).toEqual([]);
    expect(ends(given(false)).map((l) => l.split(':')[0])).toEqual(['taken']);
  });
  it('one that falls in the hour of the peace that gives it back is its holder\'s again, and that is no fault; it is one with no peace, or with a part of it given back', () => {
    /** What is said of Mantua's works in the week from its fall on, `cells` of them Austria's again in the same hour, with a peace in it or none. */
    const back = (cells: (works: readonly number[]) => readonly number[], peace: boolean): string[] => {
      const { sim, f } = siege(9, 1, 'L');
      const works = [...f.reach];
      let fallen = -1;
      const said = lines(sim, 24 * 100, (x) => {
        if (fallen >= 0 || holderOf(x, f) !== SRD) return;
        fallen = x.tick;
        for (const c of cells(works)) x.setController(c, HAB);
        if (peace) x.out.emit(x.tick, EventKind.PeaceSigned, HAB, SRD, 0, 0);
      });
      expect(fallen).toBeGreaterThan(0);
      return said.filter((l) => l.startsWith('taken: Mantua fell'));
    };
    const n = siege(9, 1, 'L').f.reach.length;
    expect(n).toBeGreaterThan(3);
    expect(back((works) => works, true)).toEqual([]);
    expect(back((works) => works, false)).toEqual([`taken: Mantua fell to SRD, ${n} of the ${n} cells of its works did not`]);
    expect(back((works) => works.slice(0, 3), true)).toEqual([`taken: Mantua fell to SRD, 3 of the ${n} cells of its works did not`]);
  }, 60_000);
  it('who walks back into it in the last hour of his retreat has not marched into it; who is on none has, though he breaks as soon as he is in', () => {
    /** The hour in which a division of Sardinia's, `left` hours of its retreat to go, is almost half way on a step into Mantua's works. */
    const step = (left: number, each: (w: World, g: number, to: number) => void = () => {}): { said: string[]; inside: boolean; left: number } => {
      const { sim, w, f } = siege(1, 0, 'L');
      const c = w.formations.cols;
      const d = Array.from({ length: 9 }, (_, k) => k).find((k) => worksAt(w, west(f, k)) !== f)!;
      const [from, to] = [west(f, d), west(f, d - 1)];
      const [g] = stand(w, SRD, 1, from);
      w.paths.set(g!, Int32Array.of(from, to));
      [c.moving[g!], c.targetCell[g!], c.stepFrac[g!], c.retreat[g!]] = [1, to, 0.45, left];
      const said = lines(sim, 1, (x) => each(x, g!, to));
      return { said, inside: worksAt(w, Math.floor(c.y[g!]!) * w.cells.w + Math.floor(c.x[g!]!)) === f, left: c.retreat[g!]! };
    };
    expect(step(1)).toEqual({ said: [], inside: true, left: 0 });
    expect(step(0)).toEqual({ said: [], inside: false, left: 0 });
    expect(step(0, (w, g, to) => {
      const c = w.formations.cols;
      [c.x[g], c.y[g], c.retreat[g]] = [(to % w.cells.w) + 0.5, Math.floor(to / w.cells.w) + 0.5, 5];
    })).toEqual({ said: ["inside: a formation of SRD's marched into Mantua, HAB's"], inside: true, left: 5 });
  });
  it('nobody marches into it: not who is on a road along the water by a corner of its works, nor under whose feet a cell of them is won back; but who leaves the road, or is on another', () => {
    // Down the coast by the west of Königsberg's works: the way over land leads round water by their corner.
    type Way = [size: 'S' | 'L', foe: string, name: string, cells: [dx: number, dy: number][]];
    const KOENIGSBERG: Way = ['L', 'PRE', 'Königsberg', [[-2, -1], [-2, 0], [-2, 1], [-2, 2]]];
    const road = (each: (w: World, f: Fortress, g: number, inside: boolean) => void, [size, foe, name, cells] = KOENIGSBERG): { inside: number; said: string[] } => {
      const { sim, w } = war(size, SRD, id(foe));
      const f = fort(w, name);
      ground(w, f, SRD, 6);
      const way = cells.map(([dx, dy]) => f.cell + dy * w.cells.w + dx);
      const c = w.formations.cols;
      const [g] = stand(w, SRD, 1, way[0]!);
      w.paths.set(g!, Int32Array.from(way));
      [c.moving[g!], c.targetCell[g!]] = [1, way.at(-1)!];
      let inside = 0;
      const said = lines(sim, 40, (q) => {
        const at = worksAt(q, Math.floor(c.y[g!]!) * q.cells.w + Math.floor(c.x[g!]!)) === f;
        if (at) inside++;
        each(q, f, g!, at);
      });
      return { inside, said };
    };
    const kept = road(() => {});
    expect(kept.inside).toBeGreaterThan(0);
    expect(kept.said).toEqual([]);
    let off = false;
    const left = road((w, f, g, inside) => {
      if (!inside || off) return;
      off = true;
      w.formations.cols.x[g] = (f.cell % w.cells.w) + 0.5;
    });
    expect(left.said).toEqual(["inside: a formation of SRD's marched into Königsberg, PRE's"]);
    // By the north of Africa from the east of Ceuta to its west, at a small map's size: the cells' points lie so that the straight line between them passes by its corner.
    const byCeuta = road(() => {}, ['S', 'ESP', 'Ceuta', [[0, 1], [-1, 0]]]);
    expect(byCeuta.inside).toBeGreaterThan(0);
    expect(byCeuta.said).toEqual([]);
    // Inland a step is a straight line: who is off it is on no road.
    let sent = false;
    expect(said((x, f) => {
      if (sent || x.tick % 48 !== 0) return;
      sent = true;
      const [g] = stand(x, SRD, 1, west(f, 3));
      orderMove(x, g!, (f.cell % x.cells.w) - 5.5, Math.floor(f.cell / x.cells.w) + 0.5);
      x.formations.cols.x[g!] = (f.cell % x.cells.w) + 0.5;
    })).toEqual(['inside']);
    // A cell of the works that an army of Sardinia's holds and stands on, won back by Austria's.
    const { sim, w, f } = siege(3, 0, 'L');
    const cell = west(f, 1);
    w.setController(cell, SRD);
    const [g] = stand(w, SRD, 1, cell);
    let h = 0;
    expect(lines(sim, 12, (q) => void (++h === 5 && q.setController(cell, HAB)))).toEqual([]);
    expect(worksAt(w, Math.floor(w.formations.cols.y[g!]!) * w.cells.w + Math.floor(w.formations.cols.x[g!]!))).toBe(f);
  });
  it('who comes ashore where all the land is its works has marched into none; who has land beside them, or was not aboard, has', () => {
    /** A brigade of Sardinia's goes ashore at the fortress; `each`: after the hour's step. */
    const landed = (size: 'S' | 'L', name: string, each: (w: World, f: Fortress, g: number) => void = () => {}, aboard = true): { said: string[]; inside: boolean } => {
      const { sim, w } = war(size, SRD, id(name === 'Valletta' ? 'ENG' : 'HAB'));
      const f = fort(w, name);
      const { water } = landingOf(w, f.cell)!;
      const [ship] = stand(w, SRD, 1, water, 'troopship_group');
      const [g] = stand(w, SRD, 1, aboard ? water : fort(w, 'Genoa').cell, 'line_brigade');
      if (aboard) w.embarked.set(g!, { fleet: ship!, water, land: f.cell, target: f.cell });
      const said = lines(sim, 1, (q) => each(q, f, g!));
      const c = w.formations.cols;
      return { said, inside: worksAt(w, Math.floor(c.y[g!]!) * w.cells.w + Math.floor(c.x[g!]!)) === f };
    };
    /** Set down in the works in the first hour, whatever the rule did. */
    let set = false;
    const into = (w: World, f: Fortress, g: number): void => {
      if (set) return;
      set = true;
      [w.formations.cols.x[g], w.formations.cols.y[g]] = w.cellPoint(f.cell);
    };
    // Malta is one cell of the smallest map, and Valletta's.
    expect(landed('S', 'Valletta')).toEqual({ said: [], inside: true });
    expect(landed('S', 'Valletta', into, false)).toEqual({ said: ["inside: a formation of SRD's marched into Valletta, ENG's"], inside: true });
    set = false;
    expect(landed('L', 'Venice')).toEqual({ said: [], inside: false });
    expect(landed('L', 'Venice', into)).toEqual({ said: ["inside: a formation of SRD's marched into Venice, HAB's"], inside: true });
  });
  it('who leads it stands over a strait from it, with nobody on its own land; nothing of the kind of one alone in the sea, nor where they were there until they had been counted (ROADMAP R543)', () => {
    /** What is said of the days after the first of Naples' siege of Messina; `far`: its men gone over the strait then, and the fortress besieged from there, as before R543. */
    const said = (far: boolean, each: (w: World, ids: readonly number[]) => void = () => {}): string[] => {
      const { sim, w, f, by, across, here } = messina();
      const ids = stand(w, by, 5, here);
      expect(lines(sim, 24, () => {})).toEqual([]);
      expect(w.sieges).toHaveLength(1);
      if (far) {
        (w.forts as unknown as { ring: Map<number, Fortress[]> }).ring.set(across, [f]);
        const c = w.formations.cols;
        for (const g of ids) [c.x[g], c.y[g]] = [(across % w.cells.w) + 0.5, Math.floor(across / w.cells.w) + 0.5];
      }
      return lines(sim, 2 * STEP, (x) => each(x, ids));
    };
    expect(said(false)).toEqual([]);
    expect(said(true)).toEqual(Array.from({ length: 2 }, () => "shore: NAP besieges Messina, SRD's, with nobody on its land"));
    let gone = false;
    expect(said(false, (x, ids) => {
      if (gone || x.sieges[0]?.last !== x.tick - 1) return;
      gone = true;
      for (const g of ids) destroyFormation(x, g);
    })).toEqual([]);
    expect(gone).toBe(true);
    // Gibraltar at XL, its cell with water on every side, from Spain's shore.
    const rock = war('XL', id('ESP'), id('ENG'));
    const f = fort(rock.w, 'Gibraltar');
    stand(rock.w, id('ESP'), 5, ringOf(rock.w, f).find((q) => !worksAt(rock.w, q))!);
    expect(lines(rock.sim, 24, () => {})).toEqual([]);
    expect(rock.w.sieges).toMatchObject([{ fort: f.id, by: id('ESP') }]);
  }, 60_000);
  it('a fall that leaves the land behind the fortress on no front', () => {
    let fell = false;
    expect(said((x, f) => {
      if (fell || holderOf(x, f) !== SRD) return;
      fell = true;
      for (const c of worksOf(x, f)) for (const k of [c, ...frontNeighbours(x, c, [])]) x.frontier?.delete(k);
    })).toEqual(['front']);
  });
});

describe('what the map has of them', () => {
  it('the fortresses with the towns, by the name of the town; a siege with who, for how long, how many and what is left, in each snapshot', () => {
    const { sim, w, f, before, within } = siege(4, 1);
    const town = (row: number): string => SCENARIO_1848.cities[w.cities.cols.def[row]!]!.name;
    const list = fortList(w, town)!;
    expect(list).toHaveLength(w.forts!.of(w).length);
    expect(list.find((x) => x.id === f.id)).toMatchObject({ name: 'Mantua', city: f.city, men: f.garrison, holds: f.holds });
    expect(list.find((x) => x.name === 'Peschiera')).toMatchObject({ city: 0 });
    expect(siegeSection(w)).toHaveLength(0);
    hours(sim, 24 * 10);
    const row = [...siegeSection(w)];
    expect(row).toHaveLength(SIEGE_STRIDE);
    const [now] = siegesNow(w);
    expect(row[0]).toBe(f.id);
    expect(row.slice(1, 3)).toEqual([w.cities.cols.x[f.city]!, w.cities.cols.y[f.city]!].map(Math.fround));
    expect(row.slice(3, 5)).toEqual([HAB, SRD]);
    expect(row[5]).toBeCloseTo(w.sieges[0]!.spent, 5);
    expect(row[6]).toBeCloseTo((w.tick - w.sieges[0]!.since) / 24, 4);
    expect(row[7]).toBeCloseTo(now!.left, 2);
    expect(row[8]).toBeCloseTo(men(w, before), -1);
    expect(row[9]).toBeCloseTo(men(w, within) + f.garrison, -1);
    // At this pace it falls when it says.
    const left = row[7]!;
    const { at } = hours(sim, 24 * 200, () => holderOf(w, f) === SRD);
    expect(at).not.toEqual([]);
    expect((w.tick - (24 * 10)) / 24).toBeCloseTo(left, -0.7);
  });

  it('a mark over the units at a siege, in the besiegers\' colour, with the ring as full as its time is gone; none out of the picture or faded', () => {
    const calls: { arcs: { r: number; to: number; stroke: string }[]; fills: number } = { arcs: [], fills: 0 };
    let arc = { r: 0, to: 0 };
    const ctx = {
      globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1,
      save: () => {}, restore: () => {}, beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, closePath: () => {},
      arc: (_x: number, _y: number, r: number, from: number, to: number) => void (arc = { r, to: (to - from) / (2 * Math.PI) }),
      fill: () => void calls.fills++,
      stroke: () => void calls.arcs.push({ ...arc, stroke: ctx.strokeStyle }),
    };
    const cam: Camera = { cx: 100, cy: 50, scale: 10 };
    const geo: MapGeometry = { w: 2048, h: 1024, kmPerCell: 20, wrapX: false };
    const row = (x: number, spent: number): number[] => [3, x, 50, HAB, SRD, spent, 10, 20, 40_000, 9_000];
    const draw = (rows: number[], alpha = 1): SiegeMark[] => {
      Object.assign(calls, { arcs: [], fills: 0 });
      return drawSieges(ctx as unknown as CanvasRenderingContext2D, rows, cam, geo, 800, 600, alpha, (n) => `of ${n}`);
    };
    const marks = draw(row(100, 0.4));
    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ fort: 3, x: 400, y: 300 });
    expect(calls.arcs.find((a) => a.stroke === `of ${SRD}`)!.to).toBeCloseTo(0.4);
    expect(draw(row(100, 0))[0]!.fort).toBe(3);
    expect(calls.arcs.find((a) => a.stroke === `of ${SRD}`)!.to).toBeGreaterThan(0);
    expect(draw(row(900, 0.4))).toEqual([]);
    expect(draw(row(100, 0.4), 0)).toEqual([]);
  });

  it('a fortress\'s dot and name are seen from farther off than its town\'s, one besieged from farther still and before the others', () => {
    const at = (name: string, x: number, more: Partial<CityPoint> = {}): CityPoint => ({ name, x, y: 0, size: 1, capital: false, ...more });
    const plain = at('A', 0);
    const walled = at('B', 1, { fort: { id: 7, men: 8000, holds: 60 } });
    const shut = at('C', 2, { fort: { id: 8, men: 8000, holds: 60 }, besieged: true });
    for (const far of [dotMaxMPerPx, nameMaxMPerPx]) {
      expect(far(walled)).toBeGreaterThan(far(plain));
      expect(far(shut)).toBeGreaterThan(far(walled));
    }
    expect(priorityOrder([plain, walled, at('D', 3, { size: 5 }), shut])).toEqual([3, 2, 0, 1]);
  });
});

it('the names of the fortresses are those of the towns the map has, or have a place of their own', () => {
  const towns = new Set(SCENARIO_1848.cities.map((c) => c.name));
  expect(fortressesJson.fortresses.filter((f) => !towns.has(f.name) && !('lonLat' in f)).map((f) => f.name)).toEqual([]);
});
