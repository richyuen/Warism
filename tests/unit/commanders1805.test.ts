import { describe, expect, it } from 'vitest';
import file1805 from '../../data/scenarios/1805/commanders.json' with { type: 'json' };
import file1848 from '../../data/scenarios/1848/commanders.json' with { type: 'json' };
import { CommanderNews, EventKind } from '../../src/shared/events';
import { Refusal } from '../../src/shared/commands';
import { geometryOf } from '../../src/shared/scenarios';
import { Terrain } from '../../src/shared/terrain';
import { mightOf } from '../../src/sim/ai/fieldArmies';
import { beginMassing } from '../../src/sim/ai/massing';
import { type Commander, commandersWithout, ledAt, placeOf } from '../../src/sim/commanders';
import { cellOf } from '../../src/sim/data/terrain';
import { TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { commanderSystem } from '../../src/sim/systems/commanders';
import { commanderPlaces, commanderSection, commandersOf } from '../../src/worker/commanders';
import { cellDist, destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import { seaControlOf } from '../../src/sim/systems/seaControl';
import { applyCommand } from '../../src/sim/tick';
import { Domain, type World } from '../../src/sim/world';
import en from '../../src/ui/i18n/en.json';
import { loadAssets } from '../../tools/headless/assets';
import { CommanderBook } from '../helpers/commanderInvariants';
import { id1805 as id, tag1805 } from '../helpers/risingInvariants';

// ROADMAP R553, ADR-1448: the commanders of 1805 and 1848 (`src/sim/commanders.ts`), in a world that is to have them (the option `heroes`): where each stands, where he goes, what he is
// worth, what becomes of him. Years by hand: `npx tsx tools/diag/risings.ts 1 10 10 XL --world 1805 --heroes`.

const { w: W, h: H } = geometryOf('1805', 'M');
const [FRA, HAB, PRE, ENG, ESP, BAT] = [id('FRA'), id('HAB'), id('PRE'), id('ENG'), id('ESP'), id('BAT')];
type Place = readonly [lon: number, lat: number];
const ULM: Place = [10, 48.4];
const PARIS: Place = [2.35, 48.86];
const LYONS: Place = [4.8, 45.8];
const VIENNA: Place = [16.4, 48.2];
const BORDEAUX: Place = [-0.6, 44.8];
const DAY = 24;

const sim = (heroes: 'on' | 'off' | undefined, scenario: '1805' | '1848' = '1805', seed = 1): Sim =>
  new Sim({ scenario, seed, assets: loadAssets(scenario, 'M'), options: { size: 'M', ...(heroes === undefined ? {} : { heroes }) } });
const rowOf = (w: World, name: string): number => w.captains.findIndex((m) => m.id === name);
const man = (w: World, name: string): Commander | undefined => w.commanders!.find((c) => c.row === rowOf(w, name));
/** The map's cells from (x, y) to a place. */
const far = (w: World, [x, y]: readonly [number, number], [lon, lat]: Place): number => cellDist(w, x, y, ...cellOf(lon, lat, w.cells.w, w.cells.h));
/** The day `iso` of 1805's world, in its ticks. */
const tick = (iso: string): number => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1805, 8, 8)) / 36e5;

/** A world with the armies its test stands in it, `names` alone to lead them, no AI, no rising, and the wars of `at`. */
function field(names: readonly string[], ...at: [number[], number[]][]): { sim: Sim; w: World } {
  const s = sim('on');
  const w = s.world;
  w.risings = null;
  w.settings.aiEnabled = false;
  w.captains = w.captains.map((m) => (names.includes(m.id) ? { ...m, from: -Infinity } : { ...m, from: Infinity }));
  w.commanders = [];
  for (const f of w.formations.ids()) destroyFormation(w, f);
  for (const x of [...w.wars.list]) w.wars.end(x);
  for (const [a, b] of at) w.wars.start(a, b, w.tick);
  // Fair weather on the field of Ulm: nobody has the better ground.
  const [x0, y0] = cellOf(...ULM, W, H).map(Math.floor) as [number, number];
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) w.cells.terrain[(y0 + dy) * W + x0 + dx] = Terrain.Plains;
  return { sim: s, w };
}
/** `count` line divisions of nation `n` at a place, `east` cells to the east of it. */
function stand(w: World, n: number, count: number, at: Place, east = 0): number[] {
  const t = TEMPLATES_1805.findIndex((q) => q.id === 'line_division');
  const [x, y] = cellOf(at[0], at[1], W, H).map(Math.floor) as [number, number];
  return Array.from({ length: count }, () => {
    const f = w.formations.create();
    const k = w.formations.cols;
    [k.nation[f], k.template[f], k.x[f], k.y[f], k.supply[f], k.org[f]] = [n, t, x + east + 0.5, y + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
}
/** Puts the man `name` at the head of formation `f`. */
function lead(w: World, name: string, f: number): Commander {
  const c: Commander = { row: rowOf(w, name), x: 0, y: 0, at: f, to: 0, captor: 0, free: 0, kept: 0 };
  w.commanders!.push(c);
  w.commanders!.sort((a, b) => a.row - b.row);
  return c;
}
/** An hour of the commanders alone: nobody marches, nobody fires. Gives its news: [what, who, the nation, of whom]. */
function hour(w: World, days = 0): [number, string, number, number][] {
  const news: [number, string, number, number][] = [];
  for (let h = 0; h < Math.max(1, days * DAY); h++) {
    w.out.events.length = 0;
    commanderSystem(w);
    for (let i = 0; i < w.out.events.length; i += 6) {
      if (w.out.events[i + 1] !== EventKind.CommanderNews) continue;
      const [a, b] = [w.out.events[i + 2]!, w.out.events[i + 3]!];
      const rest = Math.floor(b / CommanderNews.each);
      news.push([rest % CommanderNews.kinds, w.captains[b % CommanderNews.each]!.id, a, Math.floor(rest / CommanderNews.kinds)]);
    }
    (w as { tick: number }).tick++;
  }
  return news;
}

describe('the commanders at the start (ROADMAP R553)', () => {
  it.each(['1805', '1848'] as const)('of %s stand each where the file has him, with a formation of his own nation, and those of a later day do not', (year) => {
    const w = sim('on', year).world;
    const file = (year === '1805' ? file1805 : file1848).commanders as unknown as { id: string; nation: string; at: [number, number]; from?: string }[];
    const tags = (n: number): string => (year === '1805' ? tag1805(n) : w.captains.length > 0 ? file.find((m) => w.captains[rowOf(w, m.id)]!.nation === n)!.nation : '');
    expect(w.commanders!.length).toBeGreaterThan(10);
    const off: string[] = [];
    for (const m of file) {
      const c = man(w, m.id);
      const n = w.captains[rowOf(w, m.id)]!.nation;
      const lives = w.nations.cols.living[n] === 1;
      if (m.from !== undefined || !lives) {
        if (c) off.push(`${m.id} is there on the first day`);
        continue;
      }
      if (!c || c.at === 0) {
        off.push(`${m.id} is not there`);
        continue;
      }
      const f = w.formations.cols;
      if (f.nation[c.at] !== n || tags(n) !== m.nation) off.push(`${m.id} leads another state's`);
      // The nearest of its army to the place the file has, but for those that others lead: each has one of his own.
      if (w.commanders!.some((o) => o !== c && o.at === c.at)) off.push(`${m.id} shares his with another`);
      const d = far(w, placeOf(w, c), m.at);
      w.formations.forEach((g) => {
        if (f.nation[g] === n && !w.isFleet(g) && !w.commanders!.some((o) => o.at === g) && far(w, [f.x[g]!, f.y[g]!], m.at) < d - 1e-9) off.push(`${m.id} is not with the nearest`);
      });
      // Within some 100 km of it, as cells of the default size.
      if (d > w.atSize(7.5)) off.push(`${m.id} stands ${(d / w.atSize(1)).toFixed(1)} cells of M off`);
    }
    expect(off).toEqual([]);
  });

  it('are where one looks for them: Napoleon by Paris, Davout at Luxembourg, Archduke Charles on the Adige, Kutuzov on the border of Austria', () => {
    const w = sim('on').world;
    const at = (name: string, place: Place): number => far(w, placeOf(w, man(w, name)!), place) / w.atSize(1);
    expect(at('napoleon', PARIS)).toBeLessThan(2);
    expect(at('davout', [6.13, 49.61])).toBeLessThan(2);
    expect(at('archduke_charles', [11.4, 45.4])).toBeLessThan(2);
    expect(at('kutuzov', [25.6, 50.15])).toBeLessThan(2);
  });

  it('are not in a world that is not to have them, which is the same as before there were any', () => {
    const [none, off, on] = [sim(undefined), sim('off'), sim('on')];
    expect(none.world.commanders).toBeNull();
    expect(off.world.commanders).toBeNull();
    expect(off.hash()).toBe(none.hash());
    // Nor does their being there change anything else of the start.
    expect(on.hash()).not.toBe(none.hash());
    on.world.commanders = null;
    expect(on.hash()).toBe(none.hash());
  });

  it('have each a name, a worth and a place on the map of their time', () => {
    for (const [year, file] of [['1805', file1805], ['1848', file1848]] as const) {
      const w = sim('off', year).world;
      for (const m of file.commanders) {
        expect(en, m.id).toHaveProperty([`commander.${m.id}`]);
        const c = w.captains[rowOf(w, m.id)]!;
        expect(c.nation, m.id).toBeGreaterThan(0);
        expect(c.worth).toBe(m.worth);
        expect(c.x >= 0 && c.y >= 0 && c.x < w.cells.w && c.y < w.cells.h, m.id).toBe(true);
      }
    }
  });
});

describe('a commander', () => {
  it('comes on his day and goes on another, and both are told', () => {
    const w = sim('on').world;
    const at = (iso: string): [number, string, number, number][] => {
      (w as { tick: number }).tick = tick(iso);
      return hour(w).filter(([, who]) => ['wellington', 'bernadotte', 'charles_john', 'kutuzov'].includes(who));
    };
    expect(man(w, 'wellington')).toBeUndefined();
    expect(at('1805-09-09')).toEqual([]);
    expect(at('1805-09-10')).toEqual([[CommanderNews.comes, 'wellington', ENG, 0]]);
    expect(w.formations.cols.nation[man(w, 'wellington')!.at]).toBe(ENG);
    expect(at('1810-08-20')).toEqual([]);
    expect(at('1810-08-21')).toEqual([[CommanderNews.leaves, 'bernadotte', FRA, 0]]);
    expect(man(w, 'bernadotte')).toBeUndefined();
    expect(at('1810-11-02')).toEqual([[CommanderNews.comes, 'charles_john', id('SVE'), 0]]);
    expect(at('1813-04-28')).toEqual([[CommanderNews.dies, 'kutuzov', id('RUE'), 0]]);
  });

  it('serves while his nation has an army, and comes back to it without a word when it has one again', () => {
    const { w } = field(['napoleon']);
    expect(hour(w)).toEqual([]);
    expect(w.commanders).toEqual([]);
    const [f] = stand(w, FRA, 1, LYONS);
    // At the next day's start.
    expect(hour(w, 1)).toEqual([]);
    expect(man(w, 'napoleon')!.at).toBe(f);
    destroyFormation(w, f!);
    expect(hour(w)).toEqual([]);
    expect(w.commanders).toEqual([]);
  });

  it('is where his formation is, and rides ten cells a day to another', () => {
    const { w } = field(['napoleon']);
    const [here, there] = [stand(w, FRA, 1, PARIS)[0]!, stand(w, FRA, 1, LYONS)[0]!];
    const c = lead(w, 'napoleon', here);
    const f = w.formations.cols;
    [f.x[here], f.y[here]] = [f.x[here]! + 1, f.y[here]! + 1];
    hour(w);
    expect(placeOf(w, c)).toEqual([f.x[here], f.y[here]]);
    [c.x, c.y, c.at, c.to] = [f.x[here]!, f.y[here]!, 0, there];
    const way = cellDist(w, c.x, c.y, f.x[there]!, f.y[there]!);
    hour(w);
    expect(cellDist(w, c.x, c.y, f.x[there]!, f.y[there]!)).toBeCloseTo(way - w.atSize(10) / DAY, 9);
    let hours = 1;
    while (c.at === 0 && hours < 200) {
      hour(w);
      hours++;
    }
    expect(c).toMatchObject({ at: there, to: 0 });
    expect(hours).toBe(Math.ceil(way / (w.atSize(10) / DAY)));
  });

  it('without his formation goes to one of his own beside it, is taken where an enemy is, and rides to the nearest else', () => {
    const war: [number[], number[]] = [[FRA], [HAB]];
    const lost = (own: [Place, number?] | null, foe: [Place, number?] | null, at = ULM): { w: World; c: Commander; news: ReturnType<typeof hour> } => {
      const { w } = field(['napoleon'], war);
      const f = stand(w, FRA, 1, at)[0]!;
      const others = own ? stand(w, FRA, 1, own[0], own[1]) : [];
      if (foe) stand(w, HAB, 1, foe[0], foe[1]);
      const rest = stand(w, FRA, 1, LYONS)[0]!;
      const c = lead(w, 'napoleon', f);
      destroyFormation(w, f);
      expect(c).toMatchObject({ at: 0, to: 0 });
      const news = hour(w);
      expect([c.at, c.to]).toEqual(own && others.includes(c.at) ? [others[0], 0] : c.captor ? [0, 0] : [0, rest]);
      return { w, c, news };
    };
    // One of his own a cell off, though the enemy is as near.
    expect(lost([ULM, 1], [ULM, -1])).toMatchObject({ c: { captor: 0 }, news: [] });
    // None, and an enemy three cells off.
    const { w, c, news } = lost(null, [ULM, 3]);
    expect(c.captor).toBe(HAB);
    expect(news).toEqual([[CommanderNews.taken, 'napoleon', FRA, HAB]]);
    // An enemy of nobody's of his takes nobody.
    expect(lost(null, null)).toMatchObject({ c: { captor: 0 }, news: [] });
    expect(lost(null, [ULM, 9])).toMatchObject({ c: { captor: 0 }, news: [] });
    // He is held for 120 days, and is then with the formation nearest his capital.
    const said = hour(w, 119);
    expect(said).toEqual([]);
    expect(c.captor).toBe(HAB);
    expect(hour(w, 2)).toEqual([[CommanderNews.free, 'napoleon', FRA, HAB]]);
    expect(w.formations.cols.nation[c.at]).toBe(FRA);
  });

  it('is taken on a shore only where the enemy holds the water: else a boat has him off, to the nearest of his own', () => {
    const CORUNNA: Place = [-8.4, 43.3];
    const KENT: Place = [1.1, 51.1];
    /** Moore without his army, the French and their Dutch three cells off, `holds` in every sea: who has him then, and where he goes. */
    const moore = (at: Place, holds: number, ...with_: number[]): 'taken' | 'home' | 'nowhere' => {
      const { w } = field(['moore'], [[ENG, ...with_], [FRA, BAT]]);
      seaControlOf(w).holder.fill(holds);
      const f = stand(w, ENG, 1, at)[0]!;
      const home = stand(w, ENG, 1, KENT)[0]!;
      stand(w, FRA, 1, at, 3);
      const c = lead(w, 'moore', f);
      destroyFormation(w, f);
      const news = hour(w);
      if (c.captor !== 0) return news.length === 1 && c.captor === FRA ? 'taken' : 'nowhere';
      return news.length === 0 && c.to === home ? 'home' : 'nowhere';
    };
    expect(moore(CORUNNA, ENG)).toBe('home');
    // Nobody's sea has a boat for him too, and that of a friend, or of a state which is not in it.
    expect(moore(CORUNNA, 0)).toBe('home');
    expect(moore(CORUNNA, ESP, ESP)).toBe('home');
    expect(moore(CORUNNA, ESP)).toBe('home');
    // The enemy's has none, whichever of them holds it.
    expect(moore(CORUNNA, FRA)).toBe('taken');
    expect(moore(CORUNNA, BAT)).toBe('taken');
    // And no boat comes to Ulm.
    expect(moore(ULM, ENG)).toBe('taken');
  });

  it('is not held by a formation of his that goes over: he rides to one that did not (Radetzky at Milan, March 1848)', () => {
    const { w } = field(['archduke_charles'], [[HAB], [FRA]]);
    const f = stand(w, HAB, 1, VIENNA)[0]!;
    const rest = stand(w, HAB, 1, ULM)[0]!;
    const c = lead(w, 'archduke_charles', f);
    w.formations.cols.nation[f] = FRA;
    expect(hour(w)).toEqual([]);
    expect(c).toMatchObject({ at: 0, to: rest, captor: 0 });
    // Beside one that did not he is with that one at once.
    const { w: v } = field(['archduke_charles'], [[HAB], [FRA]]);
    const [g, by] = [stand(v, HAB, 1, VIENNA)[0]!, stand(v, HAB, 1, VIENNA, 1)[0]!];
    const d = lead(v, 'archduke_charles', g);
    v.formations.cols.nation[g] = FRA;
    expect(hour(v)).toEqual([]);
    expect(d).toMatchObject({ at: by, to: 0, captor: 0 });
  });

  it('is let go at the peace', () => {
    const { w } = field(['blucher'], [[FRA], [PRE]]);
    const f = stand(w, PRE, 1, ULM)[0]!;
    const home = stand(w, PRE, 1, [13.4, 52.5])[0]!;
    stand(w, FRA, 2, ULM, 1);
    const c = lead(w, 'blucher', f);
    destroyFormation(w, f);
    expect(hour(w)).toEqual([[CommanderNews.taken, 'blucher', PRE, FRA]]);
    expect(hour(w, 10)).toEqual([]);
    w.wars.end(w.wars.list[0]!);
    expect(hour(w)).toEqual([[CommanderNews.free, 'blucher', PRE, FRA]]);
    expect(c).toMatchObject({ at: home, captor: 0, free: 0 });
  });

  it('of a formation that is another state\'s now is without one', () => {
    const { w } = field(['napoleon']);
    const [f, g] = [stand(w, FRA, 1, ULM)[0]!, stand(w, FRA, 1, LYONS)[0]!];
    const c = lead(w, 'napoleon', f);
    w.formations.cols.nation[f] = HAB;
    hour(w);
    expect(c).toMatchObject({ at: 0, to: g });
  });
});

describe('where he goes', () => {
  /** France's main army on the Danube with an enemy before it, a small one before Spain, and a reserve at Lyons. */
  const two = (names: readonly string[]): { w: World; main: number[]; small: number[]; rest: number[] } => {
    const { w } = field(names, [[FRA], [HAB]]);
    const main = stand(w, FRA, 7, ULM);
    const small = stand(w, FRA, 2, [9.2, 45.5]);
    const rest = stand(w, FRA, 12, [-1.7, 48.1]);
    stand(w, HAB, 5, ULM, 6);
    stand(w, HAB, 1, [10.9, 45.4]);
    return { w, main, small, rest };
  };

  it('is the army before the enemy, the greater of two, and not the one at rest though it is greater; the best man first', () => {
    const { w, main, small, rest } = two(['napoleon', 'davout', 'soult']);
    for (const name of ['napoleon', 'davout', 'soult']) lead(w, name, rest[0]!);
    hour(w);
    const to = (name: string): number => man(w, name)!.to;
    expect(main).toContain(to('napoleon'));
    // Where the first is a second is of half the use, and a third of a third of it: of the 7 divisions before the enemy he has 2.3 still, a fourth 1.75, and with the small army 2.
    expect(main).toContain(to('davout'));
    expect(main).toContain(to('soult'));
    lead(w, 'suchet', rest[0]!);
    w.captains = w.captains.map((m) => (m.id === 'suchet' ? { ...m, from: -Infinity } : m));
    hour(w, 1);
    expect(small).toContain(to('suchet'));
  });

  it('is no other while his own is worth as much, nor while it is in a fight; and in peace he stays', () => {
    const { w, main, small } = two(['napoleon']);
    const c = lead(w, 'napoleon', small[0]!);
    w.formations.cols.engaged[small[0]!] = 1;
    hour(w, 2);
    expect(c.at).toBe(small[0]);
    w.formations.cols.engaged[small[0]!] = 0;
    hour(w, 1);
    expect(main).toContain(c.to);
    const { w: calm, small: there } = two(['napoleon']);
    for (const x of [...calm.wars.list]) calm.wars.end(x);
    const d = lead(calm, 'napoleon', there[0]!);
    hour(calm, 3);
    expect(d.at).toBe(there[0]);
    // Two armies of a size before two enemies: he does not leave his own for the other.
    const { w: even } = field(['napoleon'], [[FRA], [HAB]]);
    const [a, b] = [stand(even, FRA, 4, ULM), stand(even, FRA, 5, [9.2, 45.5])];
    stand(even, HAB, 3, ULM, 6);
    stand(even, HAB, 3, [11.5, 45.4]);
    const e = lead(even, 'napoleon', a[0]!);
    hour(even, 5);
    expect(e.at).toBe(a[0]);
    destroyFormation(even, a[3]!);
    destroyFormation(even, a[2]!);
    hour(even, 1);
    expect(b).toContain(e.to || e.at);
  });

  it('is no shore with the enemy on the other: Wellington is not in Kent for the French at Calais while Britain fights in Spain', () => {
    const { w } = field(['moore'], [[ENG], [FRA]]);
    const kent = stand(w, ENG, 8, [1.2, 51.1]);
    const spain = stand(w, ENG, 3, [-2.9, 43.1]);
    stand(w, FRA, 4, [1.9, 50.85]);
    const c = lead(w, 'moore', kent[0]!);
    hour(w, 1);
    // Nobody before either: he stays with the greater.
    expect(c.at).toBe(kent[0]);
    stand(w, FRA, 2, [-2.4, 42.8]);
    hour(w, 1);
    expect(spain).toContain(c.to || c.at);
  });

  it('is the border of a war that is prepared, before there is an enemy', () => {
    const { w } = field(['napoleon']);
    const border = stand(w, FRA, 6, [7.6, 48.4]);
    const home = stand(w, FRA, 8, [-1.7, 48.1]);
    const c = lead(w, 'napoleon', home[0]!);
    hour(w, 1);
    expect(c.at).toBe(home[0]);
    w.settings.aiEnabled = true;
    const badeners = id('BAD');
    expect(beginMassing(w, FRA, badeners, Math.floor(w.tick / DAY))).toBe(true);
    w.settings.aiEnabled = false;
    // Two armies of France's: the one by the border is worth more to him though it is the smaller.
    hour(w, 1);
    expect(border).toContain(c.to || c.at);
  });

  it('is where the player sent him, until he is without his formation', () => {
    const { w, small } = two(['napoleon']);
    const c = lead(w, 'napoleon', small[0]!);
    c.kept = 1;
    hour(w, 5);
    expect(c.at).toBe(small[0]);
    destroyFormation(w, small[0]!);
    expect(c.kept).toBe(0);
  });
});

describe('what he is worth', () => {
  /** The men `left` and `right` lost in twelve hours of battle, four divisions of each; a man of `left` leads it if given. */
  const lost = (left: number, right: number, name?: string, luck = 0, seed = 1): [number, number] => {
    const { sim: s, w } = field(name === undefined ? [] : [name], [[left], [right]]);
    (w as { seed: number }).seed = seed;
    const rules = w.warfare!;
    Object.assign(rules, { battles: { ...rules.battles, luck }, worth: new Map() });
    const both = [stand(w, left, 4, ULM), stand(w, right, 4, ULM, 1)] as const;
    if (name !== undefined) lead(w, name, both[0][0]!);
    const men = (ids: readonly number[]): number => ids.reduce((sum, f) => sum + (w.formations.has(f) ? w.formations.cols.strength[f]! : 0), 0);
    const had = both.map(men) as [number, number];
    s.step(12);
    return [had[0] - men(both[0]), had[1] - men(both[1])];
  };

  it('is that much more fire of his whole camp, for whichever side he leads', () => {
    for (const [left, right, name] of [[FRA, HAB, 'napoleon'], [HAB, FRA, 'archduke_charles']] as const) {
      const [with_, without] = [lost(left, right, name), lost(left, right)];
      const more = with_[1] / with_[0] / (without[1] / without[0]);
      const { worth } = file1805.commanders.find((m) => m.id === name)!;
      expect(more).toBeGreaterThan(1 + (worth - 1) * 0.9);
      expect(more).toBeLessThan(1 + (worth - 1) * 1.6);
    }
  });

  it('is that of the better of two, of those who are at the battle, for their own camp alone; and a prisoner\'s is nothing', () => {
    const { w } = field(['napoleon', 'davout', 'archduke_charles'], [[FRA], [HAB]]);
    const [here, there] = [stand(w, FRA, 2, ULM), stand(w, FRA, 1, LYONS)];
    const foe = stand(w, HAB, 1, ULM, 1)[0]!;
    const f = w.formations.cols;
    const [x, y] = [f.x[here[0]!]!, f.y[here[0]!]!];
    const worth = (n: string): number => w.captains[rowOf(w, n)]!.worth;
    expect(ledAt(w, [FRA], x, y)).toBe(1);
    lead(w, 'davout', here[0]!);
    expect(ledAt(w, [FRA], x, y)).toBe(worth('davout'));
    expect(ledAt(w, [HAB], x, y)).toBe(1);
    const c = lead(w, 'napoleon', here[1]!);
    expect(ledAt(w, [FRA, ESP], x, y)).toBe(worth('napoleon'));
    // Whichever of the two is asked first.
    w.commanders!.reverse();
    expect(ledAt(w, [FRA], x, y)).toBe(worth('napoleon'));
    lead(w, 'archduke_charles', foe);
    expect(ledAt(w, [HAB], x, y)).toBe(worth('archduke_charles'));
    // Napoleon at Lyons: the battle is Davout's.
    c.at = there[0]!;
    expect(ledAt(w, [FRA], x, y)).toBe(worth('davout'));
    [c.at, c.captor] = [0, HAB];
    expect(ledAt(w, [FRA], x, y)).toBe(worth('davout'));
  });

  it('counts in his generals\' plans, for who stands about him', () => {
    const { w } = field(['napoleon'], [[FRA], [HAB]]);
    const [near, off, foe] = [stand(w, FRA, 1, ULM)[0]!, stand(w, FRA, 1, LYONS)[0]!, stand(w, HAB, 1, ULM, 1)[0]!];
    const before = [near, off, foe].map((f) => mightOf(w, f));
    lead(w, 'napoleon', near);
    (w as { tick: number }).tick++;
    const { worth } = w.captains[rowOf(w, 'napoleon')]!;
    const after = [near, off, foe].map((f) => mightOf(w, f));
    expect(after[0]! / before[0]!).toBeCloseTo(worth, 9);
    expect(after[1]).toBe(before[1]);
    expect(after[2]).toBe(before[2]);
  });
});

describe('his state', () => {
  it('is saved and loaded, on his way and in prison, and the world goes on the same', () => {
    const s = sim('on');
    s.step(3 * DAY);
    const w = s.world;
    const c = man(w, 'napoleon')!;
    const to = w.formations.ids().find((f) => w.formations.cols.nation[f] === FRA && !w.isFleet(f) && cellDist(w, w.formations.cols.x[f]!, w.formations.cols.y[f]!, ...placeOf(w, c)) > w.atSize(20))!;
    const [x, y] = placeOf(w, c);
    Object.assign(c, { x, y, at: 0, to });
    Object.assign(man(w, 'davout')!, { at: 0, to: 0, captor: HAB, free: w.tick + 50, kept: 0 });
    const bytes = s.save();
    const again = sim('on');
    again.load(bytes);
    expect(again.world.commanders).toEqual(w.commanders);
    expect(again.hash()).toBe(s.hash());
    for (const g of [s, again]) g.step(3 * DAY);
    expect(again.hash()).toBe(s.hash());
    // A save of a world without them is one without them in a game that has.
    const old = sim('off');
    again.load(old.save());
    expect(again.world.commanders).toBeNull();
  });
});

describe('the checker of commanders', () => {
  it('says nothing of a year, and finds each of its rules broken', () => {
    const s = sim('on');
    const w = s.world;
    const book = new CommanderBook(tag1805, '1805');
    const said: string[] = [];
    book.open(w);
    const run = (hours: number): void =>
      s.step(hours, (x) => {
        said.push(...book.check(x, x.out.events));
        x.out.events.length = 0;
        x.out.fires.length = 0;
        book.open(x);
      });
    run(60 * DAY);
    expect(said).toEqual([]);
    /** What it says of the hour in which `change` was done to the world after its own. */
    const broken = (change: (c: Commander) => void, name = 'napoleon'): string[] => {
      const kept = structuredClone(w.commanders);
      book.open(w);
      (w as { tick: number }).tick++;
      change(man(w, name)!);
      const out = book.check(w, w.out.events);
      w.out.events.length = 0;
      (w as { tick: number }).tick--;
      w.commanders = kept;
      book.open(w);
      return out.map((l) => l.split(':')[0]!);
    };
    const f = w.formations.cols;
    const foreign = w.formations.ids().find((g) => f.nation[g] === HAB && !w.isFleet(g))!;
    const distant = w.formations.ids().find((g) => f.nation[g] === FRA && !w.isFleet(g) && cellDist(w, f.x[g]!, f.y[g]!, ...placeOf(w, man(w, 'napoleon')!)) > w.atSize(20))!;
    expect(broken(() => undefined)).toEqual([]);
    expect(broken((c) => w.commanders!.push({ ...c }))).toContain('one');
    expect(broken((c) => (c.to = c.at))).toContain('one');
    expect(broken((c) => (c.at = foreign))).toContain('own');
    expect(broken((c) => (c.at = distant))).toContain('leaps');
    // His formation, sent home by sea in that hour, had him with it: he rides from where it is now, and from nowhere else.
    const led = man(w, 'napoleon')!.at;
    expect(led).not.toBe(0);
    const [x, y] = [f.x[led]!, f.y[led]!];
    f.x[led] = x + w.atSize(60);
    expect(broken((c) => Object.assign(c, { at: 0, to: distant, x: f.x[led]!, y }))).toEqual([]);
    expect(broken((c) => Object.assign(c, { at: 0, to: distant, x: x + w.atSize(30), y }))).toContain('leaps');
    f.x[led] = x;
    // It is lost, one of his own near it takes him in, and he is sent on from there in the same hour; from where nobody stands he was not.
    const [lx, ly] = [x + w.atSize(2.9), y + 0.37];
    const [ox, oy] = [f.x[distant]!, f.y[distant]!];
    const rides = (): string[] => broken((c) => Object.assign(c, { at: 0, to: distant, x: lx, y: ly }));
    f.nation[led] = HAB;
    expect(rides()).toContain('leaps');
    [f.x[distant], f.y[distant]] = [lx, ly];
    expect(rides()).toEqual([]);
    f.nation[led] = FRA;
    expect(rides()).toContain('leaps');
    [f.x[distant], f.y[distant]] = [ox, oy];
    expect(broken((c) => Object.assign(c, { captor: ESP, at: 0, to: 0, free: w.tick + 1 }))).toEqual(expect.arrayContaining(['prison', 'news']));
    // Taken by an enemy near him, on a shore of a sea that his own nation holds, that nobody does, and that the enemy does.
    const by = w.formations.ids().find((g) => f.nation[g] === ENG && !w.isFleet(g))!;
    const kept = [f.x[by]!, f.y[by]!, f.x[led]!, f.y[led]!];
    const [sx, sy] = cellOf(1.7, 50.8, W, H);
    [f.x[by], f.y[by], f.x[led], f.y[led]] = [sx + 1, sy, sx, sy];
    const holder = seaControlOf(w).holder.slice();
    const taken = (holds: number): string[] => {
      seaControlOf(w).holder.fill(holds);
      const was = f.nation[led]!;
      const out = broken((c) => {
        f.nation[led] = HAB;
        Object.assign(c, { captor: ENG, at: 0, to: 0, x: sx, y: sy, free: w.tick + 1 });
      });
      f.nation[led] = was;
      return out;
    };
    expect(taken(FRA)).toContain('shore');
    expect(taken(0)).toContain('shore');
    expect(taken(ENG)).not.toContain('shore');
    // By those who were his own an hour ago.
    const was = f.nation[led]!;
    expect(taken(0)).toContain('over');
    f.nation[led] = was;
    seaControlOf(w).holder.set(holder);
    [f.x[by], f.y[by], f.x[led], f.y[led]] = kept as [number, number, number, number];
    expect(broken((c) => (c.kept = 1))).toContain('nobody');
    expect(broken((c) => (w.commanders = w.commanders!.filter((m) => m !== c)))).toContain('serves');
    expect(broken(() => w.out.emit(w.tick, EventKind.CommanderNews, FRA, rowOf(w, 'napoleon') + CommanderNews.each * CommanderNews.dies, 1, 1))).toContain('news');
  });
});

it('a formation that ends takes its commander from it at once', () => {
  const { w } = field(['napoleon']);
  const f = stand(w, FRA, 1, VIENNA)[0]!;
  const c = lead(w, 'napoleon', f);
  commandersWithout(w, f, 3, 4);
  expect(c).toMatchObject({ at: 0, x: 3, y: 4 });
});

it('each of an army\'s has a formation of his own, while it has as many; and aboard ship he stays with his men', () => {
  const { w } = field(['napoleon', 'davout', 'soult'], [[FRA], [HAB]]);
  const main = stand(w, FRA, 2, ULM);
  const rest = stand(w, FRA, 1, BORDEAUX)[0]!;
  stand(w, HAB, 2, ULM, 3);
  for (const name of ['napoleon', 'davout', 'soult']) lead(w, name, rest);
  hour(w);
  // Two of three before the enemy have one each; the third, of a third of the use there and still of more than at rest at Bordeaux, has to share.
  const to = ['napoleon', 'davout'].map((name) => man(w, name)!.to);
  expect(new Set(to)).toEqual(new Set(main));
  expect(main).toContain(man(w, 'soult')!.to);
  // The corps of the man at Lyons goes aboard: he is with it, though it is in no army of the land's.
  const { w: seas } = field(['moore'], [[ENG], [FRA]]);
  const corps = stand(seas, ENG, 1, [-4.1, 50.4])[0]!;
  stand(seas, ENG, 6, [1.2, 51.1]);
  stand(seas, FRA, 2, [1.6, 50.7]);
  const c = lead(seas, 'moore', corps);
  seas.embarked.set(corps, { fleet: 0, land: 0, water: 0, target: 0 });
  hour(seas, 3);
  expect(c.at).toBe(corps);
  seas.embarked.delete(corps);
  hour(seas, 1);
  expect(c.at).not.toBe(corps);
});

describe("the player's order (ROADMAP R553b)", () => {
  /** Napoleon in Vienna's fields with the army before the enemy, and one division alone at Lyons. */
  const world = (): { w: World; main: number; lone: number; foe: number } => {
    const { w } = field(['napoleon', 'archduke_charles'], [[FRA], [HAB]]);
    const main = stand(w, FRA, 3, ULM)[0]!;
    const lone = stand(w, FRA, 1, LYONS)[0]!;
    const foe = stand(w, HAB, 2, ULM, 3)[0]!;
    lead(w, 'napoleon', main);
    lead(w, 'archduke_charles', foe);
    w.settings.player = FRA;
    return { w, main, lone, foe };
  };
  const send = (w: World, nation: number, row: number, formation: number): boolean => applyCommand(w, { kind: 'sendCommander', nation, row, formation }) === Refusal.None;

  it('he rides to the formation he is called to and stays there, whatever the front; let go, he rides back to it', () => {
    const { w, main, lone } = world();
    const row = rowOf(w, 'napoleon');
    const c = man(w, 'napoleon')!;
    expect(send(w, FRA, row, lone)).toBe(true);
    expect(c).toMatchObject({ at: 0, to: lone, kept: 1 });
    expect(far(w, placeOf(w, c), ULM)).toBeLessThan(1);
    hour(w, 12);
    expect(c).toMatchObject({ at: lone, to: 0, kept: 1 });
    expect(send(w, FRA, row, 0)).toBe(true);
    hour(w, 1);
    expect(c.kept).toBe(0);
    expect(c.at === 0 && w.formations.cols.x[c.to]).toBe(w.formations.cols.x[main]);
  });

  it('is refused for another state\'s man, to another state\'s formation or a fleet, for a prisoner, for nobody, and in a world without commanders', () => {
    const { w, main, lone, foe } = world();
    const [his, charles] = [rowOf(w, 'napoleon'), rowOf(w, 'archduke_charles')];
    const fleet = w.formations.create();
    [w.formations.cols.nation[fleet], w.formations.cols.template[fleet]] = [FRA, w.rules!.templates.findIndex((q) => q.domain === Domain.sea)];
    const before = structuredClone(w.commanders);
    expect([send(w, FRA, charles, lone), send(w, FRA, his, foe), send(w, FRA, his, fleet), send(w, FRA, 999, lone), send(w, FRA, his, 60_000)]).toEqual([false, false, false, false, false]);
    expect(w.commanders).toEqual(before);
    Object.assign(man(w, 'napoleon')!, { at: 0, captor: HAB, free: w.tick + 999 });
    expect([send(w, FRA, his, main), send(w, FRA, his, 0)]).toEqual([false, false]);
    w.commanders = null;
    expect(send(w, FRA, his, main)).toBe(false);
  });

  it('ends with the control of the nation', () => {
    const { w, lone } = world();
    send(w, FRA, rowOf(w, 'napoleon'), lone);
    applyCommand(w, { kind: 'setPlayer', nation: FRA });
    expect(man(w, 'napoleon')!.kept).toBe(1);
    applyCommand(w, { kind: 'setPlayer', nation: 0 });
    expect(man(w, 'napoleon')!.kept).toBe(0);
  });
});

describe('what the page is told of them (ROADMAP R553b)', () => {
  it('where each is and was a tick before, with whom, and nothing of a prisoner; and by nation what he is worth and does', () => {
    const { w } = field(['napoleon', 'davout', 'ney', 'archduke_charles'], [[FRA], [HAB]]);
    const [main, lone] = [stand(w, FRA, 1, ULM)[0]!, stand(w, FRA, 1, LYONS)[0]!];
    const foe = stand(w, HAB, 1, ULM, 3)[0]!;
    lead(w, 'napoleon', main);
    const davout = Object.assign(lead(w, 'davout', 0), { at: 0, to: lone, x: w.formations.cols.x[lone]! + 15, y: w.formations.cols.y[lone]! });
    Object.assign(lead(w, 'ney', 0), { at: 0, captor: HAB, free: w.tick + 50 });
    lead(w, 'archduke_charles', foe);
    const before = commanderPlaces(w);
    w.formations.cols.x[main]! += 0.25;
    davout.x -= 0.5;
    const rows = commanderSection(w, before);
    const f = w.formations.cols;
    expect(rows.map((r) => [r.nameKey, r.nation, r.formation, r.riding])).toEqual([
      ['commander.napoleon', FRA, main, false], ['commander.davout', FRA, lone, true], ['commander.archduke_charles', HAB, foe, false],
    ]);
    expect(rows.map((r) => [r.x - r.prevX, r.y - r.prevY])).toEqual([[0.25, 0], [-0.5, 0], [0, 0]]);
    expect([rows[0]!.x, rows[0]!.y]).toEqual([f.x[main], f.y[main]]);
    // One who was not there a tick before is where he is.
    expect(commanderSection(w, new Map()).map((r) => r.x - r.prevX)).toEqual([0, 0, 0]);
    const of = commandersOf(w);
    expect([...of.keys()].sort((a, b) => a - b)).toEqual([FRA, HAB].sort((a, b) => a - b));
    expect(of.get(FRA)!.map((c) => [c.nameKey, c.state, c.formation, c.captor, c.days])).toEqual([
      ['commander.napoleon', 'with', main, 0, 0], ['commander.davout', 'riding', lone, 0, 2], ['commander.ney', 'prisoner', 0, HAB, 3],
    ]);
    expect(of.get(FRA)![0]!.worth).toBe(w.captains[rowOf(w, 'napoleon')]!.worth);
    w.commanders = null;
    expect([commanderSection(w, before), [...commandersOf(w)]]).toEqual([[], []]);
  });
});
