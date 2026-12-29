import { describe, expect, it } from 'vitest';
import { CAPITAL_REACH, CityLabelLayer, layoutCityLabels, NAME_CLEAR_PX, NAME_REACH_PX, nameMaxMPerPx, nameTextBox, priorityOrder, wanted, type CityPoint, type LabelState } from '../../src/render/labels/cityLabels';
import { ZOOM_HYSTERESIS, type SwitchState } from '../../src/render/timing';
import { CITIES_1938, NATIONS_1938, politicalMap1938, TAGS_1938 } from '../helpers/earth';

// PLAN 1.5: cities from Natural Earth (1938 names, filtered), every capital is a city of its
// own nation, and city names appear at T1 without overlapping.

const W = 2048;
const H = 1024;
const nations = NATIONS_1938;
const tags = TAGS_1938;
const defs = CITIES_1938;
const { owner, cities: placed } = politicalMap1938(W);

describe('1938 cities (PLAN 1.5)', () => {
  it('every living nation has exactly one capital city, in its own territory, named as its capital', () => {
    const problems = nations.flatMap((n, i) => {
      if (n.alive === false) return [];
      const caps = placed.filter((c) => c.capitalOf === i + 1);
      if (caps.length !== 1) return [`${n.tag}: ${caps.length} capital cities`];
      const c = caps[0]!;
      if (owner[c.cell] !== i + 1) return [`${n.tag}: capital ${c.name} lies in ${tags[owner[c.cell]! - 1] ?? 'no one'}'s land`];
      if (c.name !== n.capital.name) return [`${n.tag}: capital city ${c.name} ≠ ${n.capital.name}`];
      return [];
    });
    expect(problems).toEqual([]);
  });

  it('the list is a sensible 1938 gazetteer: size, 1938 names, no post-1938 cities', () => {
    expect(defs.length).toBeGreaterThan(1500);
    expect(defs.length).toBeLessThan(8000);
    expect(placed.length / defs.length).toBeGreaterThan(0.98); // all but a few remote islets sit on owned land
    const names = new Set(defs.map((c) => c.name));
    for (const n of ['Stalingrad', 'Leningrad', 'Königsberg', 'Danzig', 'Breslau', 'Lwów', 'Wilno', 'Peiping', 'Hsinking', 'Mukden', 'Batavia', 'Bombay', 'Saigon', 'Léopoldville']) {
      expect(names.has(n), n).toBe(true);
    }
    for (const n of ['Volgograd', 'Kaliningrad', 'Gdańsk', 'Beijing', 'Jakarta', 'Brasília', 'Islamabad', 'Abuja', 'Shenzhen']) expect(names.has(n), n).toBe(false);
  });

  it('cities belong to the nation that owns their land (Breslau German, Lwów Polish, Danzig the Free City)', () => {
    const ownerOf = (name: string): string => tags[placed.find((c) => c.name === name)!.owner - 1]!;
    expect(ownerOf('Breslau')).toBe('GER');
    expect(ownerOf('Lwów')).toBe('POL');
    expect(ownerOf('Wilno')).toBe('POL');
    expect(ownerOf('Königsberg')).toBe('GER');
    expect(ownerOf('Danzig')).toBe('DAN');
    expect(ownerOf('Hsinking')).toBe('MAN');
  });
});

describe('city label layout', () => {
  const geo = { w: W, h: H, kmPerCell: 40075 / W, wrapX: true };
  const points: CityPoint[] = placed.map((c) => ({ name: c.name, x: c.x, y: c.y, size: c.size, capital: c.capitalOf !== 0 }));
  const order = priorityOrder(points);
  const measure = (t: string, px: number): number => t.length * px * 0.55;
  const ber = placed.find((c) => c.name === 'Berlin')!;
  /** Layout of a 1600×900 view centred on Berlin. */
  const at = (scale: number) => layoutCityLabels(points, order, { cx: ber.x, cy: ber.y, scale }, geo, 1600, 900, measure);

  it('T0 world view: dots for big cities and capitals, no names', () => {
    const l = at(0.8); // ≈ 24 km/px
    expect(l.length).toBeGreaterThan(0);
    expect(l.filter((p) => p.nameAlpha > 0)).toEqual([]);
  });

  it('T1 (≈ 1.2 km/px): names appear, capitals first, and never overlap', () => {
    const l = at(16);
    const named = l.filter((p) => p.box);
    expect(named.length).toBeGreaterThan(20);
    expect(named.map((p) => points[p.index]!.name)).toEqual(expect.arrayContaining(['Berlin', 'Prague', 'Warsaw', 'Hamburg']));
    for (let i = 0; i < named.length; i++) {
      for (let j = i + 1; j < named.length; j++) {
        const a = named[i]!.box!;
        const b = named[j]!.box!;
        expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
      }
    }
  });

  // ADR-1252: the layout asked the states of all 5,757 cities in every frame, most of them off a phone's view, some 3 ms
  // of each frame of a pan at any zoom. A city with no copy in view is skipped before it is asked about.
  it('asks nothing of a city with no copy in view (ADR-1252)', () => {
    for (const scale of [0.8, 4, 16, 64]) {
      const asked = new Set<number>();
      const ask = (k: number): boolean => {
        asked.add(k);
        return false;
      };
      const st: SwitchState<number> = { held: ask, visible: ask, known: ask, hidden: (k) => void asked.add(k) };
      const plain = layoutCityLabels(points, order, { cx: ber.x, cy: ber.y, scale }, geo, 1600, 900, measure);
      const told = layoutCityLabels(points, order, { cx: ber.x, cy: ber.y, scale }, geo, 1600, 900, measure, { dot: st, name: st });
      // What it places is what it placed before.
      expect(told).toEqual(plain);
      for (const k of asked) {
        const c = points[k]!;
        let dx = c.x - ber.x;
        dx -= W * Math.round(dx / W);
        const sx = dx * scale + 800;
        const sy = (c.y - ber.y) * scale + 450;
        // In the view and its margins (200 px each side, 40 above and below), on one copy of the map or another.
        const near = [-W, 0, W].some((o) => sx + o * scale >= -200 && sx + o * scale <= 1800);
        expect(near && sy >= -40 && sy <= 940, `${c.name} at ${sx.toFixed(0)}, ${sy.toFixed(0)} px, scale ${scale}`).toBe(true);
      }
      if (scale >= 4) expect(asked.size, `scale ${scale}`).toBeLessThan(points.length / 4);
    }
  });

  // PLAN 2.7d: a dot or a name is a state. The layout says what is wanted; what is on now holds
  // through a band above its limit, and what is still fading out is placed without being wanted.
  describe('with the states of the frames before', () => {
    const mPerPx = (scale: number): number => (geo.kmPerCell * 1000) / scale;
    const layout = (scale: number, state: LabelState): ReturnType<typeof layoutCityLabels> => layoutCityLabels(points, order, { cx: ber.x, cy: ber.y, scale }, geo, 1600, 900, measure, state);
    const hamburg = points.findIndex((c) => c.name === 'Hamburg');
    const OFF: SwitchState<number> = { held: () => false, visible: () => false };
    /** City `i`'s part is on, nothing else. */
    const only = (i: number): SwitchState<number> => ({ held: (k) => k === i, visible: (k) => k === i });

    it('wanted: in below the limit, held through the band above it', () => {
      expect(wanted(1999, 2000, false)).toBe(true);
      // The bound is in, as the tiers' are (PLAN 7.4f22).
      expect(wanted(2000, 2000, false)).toBe(true);
      expect(wanted(2000.001, 2000, false)).toBe(false);
      expect(wanted(2000 * ZOOM_HYSTERESIS - 1, 2000, true)).toBe(true);
      expect(wanted(2000 * ZOOM_HYSTERESIS, 2000, true)).toBe(true);
      expect(wanted(2000 * ZOOM_HYSTERESIS + 0.001, 2000, true)).toBe(false);
      expect(wanted(1e9, Infinity, false)).toBe(true); // capitals' dots: at every zoom
    });

    it('a name that is on stays above its limit by the hysteresis; one that is off does not come in there', () => {
      const limit = nameMaxMPerPx(points[hamburg]!);
      const scale = (geo.kmPerCell * 1000) / (limit * 1.08); // inside the band above the limit
      expect(mPerPx(scale)).toBeGreaterThan(limit);
      const off = layout(scale, { dot: OFF, name: OFF });
      expect(off.find((p) => p.index === hamburg)!.nameAlpha).toBe(0);
      const on = layout(scale, { dot: OFF, name: only(hamburg) });
      expect(on.find((p) => p.index === hamburg)).toMatchObject({ dotAlpha: 1, nameAlpha: 1 });
    });

    it('in a pinch (ADR-1249) a dot or a name known keeps its state at any zoom; a city new to the layer goes by the zoom', () => {
      const limit = nameMaxMPerPx(points[hamburg]!);
      /** Hamburg known, its dot and its name as given; every other city new to the layer. */
      const known = (on: boolean): SwitchState<number> => ({ held: (k) => on && k === hamburg, visible: (k) => on && k === hamburg, known: (k) => k === hamburg });
      // Far past its name's limit, its name on: held on.
      const far = (geo.kmPerCell * 1000) / (limit * 3);
      expect(layout(far, { dot: known(true), name: known(true) }).find((p) => p.index === hamburg)!.nameAlpha).toBe(0);
      expect(layout(far, { dot: known(true), name: known(true), hold: true }).find((p) => p.index === hamburg)).toMatchObject({ dotAlpha: 1, nameAlpha: 1 });
      // Well inside it, its name off: held off, its dot on.
      const near = (geo.kmPerCell * 1000) / (limit / 3);
      expect(layout(near, { dot: known(true), name: known(false) }).find((p) => p.index === hamburg)!.nameAlpha).toBe(1);
      expect(layout(near, { dot: known(true), name: known(false), hold: true }).find((p) => p.index === hamburg)).toMatchObject({ dotAlpha: 1, nameAlpha: 0 });
      // The others, unknown, as the zoom has them: the same with and without the hold.
      const others = (l: ReturnType<typeof layoutCityLabels>): string => l.filter((p) => p.index !== hamburg).map((p) => `${p.index}:${p.dotAlpha}:${p.nameAlpha}`).join(' ');
      expect(others(layout(near, { dot: known(true), name: known(false), hold: true }))).toBe(others(layout(near, { dot: known(true), name: known(false) })));
    });

    it('what still fades out is placed with its box, and wants nothing', () => {
      // Far out, where only capitals and the largest cities have dots: a town that was on.
      const town = points.findIndex((c) => !c.capital && c.size === 1 && Math.abs(c.x - ber.x) < 20 && Math.abs(c.y - ber.y) < 10);
      expect(town).toBeGreaterThanOrEqual(0);
      const scale = (geo.kmPerCell * 1000) / 4000;
      expect(layout(scale, { dot: OFF, name: OFF }).some((p) => p.index === town)).toBe(false);
      // Its dot is still on screen, on its way out: no longer held, and not wanted at this zoom.
      const lingering = layout(scale, { dot: { held: () => false, visible: (i) => i === town }, name: OFF }).find((p) => p.index === town)!;
      expect(lingering).toMatchObject({ dotAlpha: 0, nameAlpha: 0 });
      expect(lingering.box).toBeDefined();
    });

    it('tells the cities in view that have nothing to show, and no others', () => {
      const scale = (geo.kmPerCell * 1000) / 4000;
      const hidden: number[] = [];
      const hiddenNames: number[] = [];
      const placed = layout(scale, { dot: { ...OFF, hidden: (i) => hidden.push(i) }, name: { ...OFF, hidden: (i) => hiddenNames.push(i) } });
      expect(hidden.length).toBeGreaterThan(20);
      expect(hiddenNames).toEqual(hidden); // the dot and the name of such a city, both
      const shown = new Set(placed.map((p) => p.index));
      for (const i of hidden) {
        expect(shown.has(i)).toBe(false);
        // In view: within the 1600 × 900 px around Berlin, with the layout's margin.
        expect(Math.abs((points[i]!.x - ber.x) * scale)).toBeLessThanOrEqual(1000);
        expect(Math.abs((points[i]!.y - ber.y) * scale)).toBeLessThanOrEqual(490);
      }
      // Every city in view is one or the other.
      const inView = points.filter((c) => Math.abs((c.x - ber.x) * scale) <= 800 && Math.abs((c.y - ber.y) * scale) <= 450).length;
      expect(new Set([...hidden, ...shown]).size).toBeGreaterThanOrEqual(inView);
    });
  });

  it('zooming in from T1 names smaller cities that T1 left unnamed', () => {
    const named = (scale: number): Set<number> => new Set(at(scale).filter((p) => p.box).map((p) => p.index));
    const t1 = named(16);
    const fresh = [...named(48)].filter((i) => !t1.has(i));
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.some((i) => points[i]!.size <= 2)).toBe(true);
  });
});

// PLAN 2.7r: a name keeps clear of what the frame gives it as obstacles (the T0 counters, the
// capital flags): it takes the first place by its dot that is free, keeps that place to the pixel
// while any of it is on screen, and is left out when it has none.
describe('city names among obstacles (PLAN 2.7r)', () => {
  const geo = { w: 100, h: 100, kmPerCell: 1, wrapX: false };
  const town: CityPoint[] = [{ name: 'Sample', x: 50, y: 50, size: 3, capital: true }];
  const measure = (t: string, px: number): number => t.length * px * 0.55;
  const cam = { cx: 50, cy: 50, scale: 8 }; // 125 m/px: the dot at 400, 300 of an 800 × 600 view
  const OFF: SwitchState<number> = { held: () => false, visible: () => false };
  const ON: SwitchState<number> = { held: () => true, visible: () => true };
  type Rect = { x: number; y: number; w: number; h: number; clear?: number };
  /** A counter: a name takes a place only with room to spare beside it. */
  const counterAt = (x: number, y: number): Rect => ({ x, y, w: 44, h: 14, clear: NAME_CLEAR_PX });
  const hit = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const lay = (obstacles: Rect[], state: LabelState = { dot: OFF, name: OFF }) => layoutCityLabels(town, [0], cam, geo, 800, 600, measure, state, obstacles)[0]!;
  /** The letters of a placed name. */
  const letters = (p: ReturnType<typeof lay>): Rect => nameTextBox(p.box!);

  const alone = lay([]);
  it('with nothing in the way a name stands to the right of its dot, as it always did', () => {
    expect(alone).toMatchObject({ nameAlpha: 1, side: 0 });
    expect(alone.box!.x).toBeGreaterThan(400);
    expect(alone.box!.y + alone.box!.h / 2).toBeCloseTo(300, 9);
  });

  it('a counter on that place: the next free place is taken, and the letters are clear of it', () => {
    // A counter to the right of the dot, where the name stood.
    const counter = counterAt(412, 293);
    const p = lay([counter]);
    expect(p).toMatchObject({ nameAlpha: 1, side: 1 }); // to the left
    expect(p.box!.x + p.box!.w).toBeLessThan(400);
    expect(hit(letters(p), counter)).toBe(false);
  });

  it('a counter on the dot: the name stands past it, as near as the counter leaves room', () => {
    const counter = counterAt(378, 293); // centred on the dot: no place beside the dot is clear of it
    const p = lay([counter]);
    expect(p).toMatchObject({ nameAlpha: 1, side: 8 }); // past it, to the right
    expect(letters(p).x - (counter.x + counter.w)).toBeCloseTo(NAME_CLEAR_PX + 1, 9);
    expect(hit(letters(p), counter)).toBe(false);
    // With a wall to the right of that counter too, past it to the left; with one there as well, below it.
    const right = { x: 422, y: 280, w: 120, h: 40 };
    const left = { x: 258, y: 280, w: 120, h: 40 };
    expect(lay([counter, right])).toMatchObject({ nameAlpha: 1, side: 9 });
    const under = lay([counter, right, left]);
    expect(under).toMatchObject({ nameAlpha: 1, side: 10 });
    expect(hit(letters(under), counter)).toBe(false);
  });

  // ROADMAP R533: Kassel's name stood at Arolsen's dot and Arolsen's at Kassel's, each past the brigade on Kassel's.
  it('no name stands on another capital\'s dot, nor past one', () => {
    // Two capitals 48 px apart, a marker on the eastern one's dot; the eastern one is the larger and comes first.
    const two: CityPoint[] = [{ name: 'Kassel', x: 50, y: 50, size: 4, capital: true }, { name: 'Arolsen', x: 44, y: 50, size: 2, capital: true }];
    const marker = counterAt(378, 293);
    // Something on the right of it, so that its first place is past the marker to the left.
    const wall = { x: 422, y: 280, w: 200, h: 40 };
    const [kassel, arolsen] = layoutCityLabels(two, [0, 1], cam, geo, 800, 600, measure, { dot: OFF, name: OFF }, [marker, wall]);
    expect(lay([marker, wall]), 'with no other capital there').toMatchObject({ nameAlpha: 1, side: 9 });
    expect(kassel).toMatchObject({ nameAlpha: 1, side: 10 });
    expect(arolsen).toMatchObject({ nameAlpha: 1 });
    for (const [own, other] of [[kassel!, arolsen!], [arolsen!, kassel!]] as const) {
      const [x0, x1] = [Math.min(own.sx, own.box!.x), Math.max(own.sx, own.box!.x + own.box!.w)];
      const [y0, y1] = [Math.min(own.sy, own.box!.y), Math.max(own.sy, own.box!.y + own.box!.h)];
      expect(other.sx > x0 && other.sx < x1 && other.sy > y0 && other.sy < y1).toBe(false);
    }
    // One held where the other's dot has come under it moves; a town that is no capital is no hindrance.
    const held = { ...lay([marker, wall]) };
    const place = { side: 9, dx: held.box!.x - 400, dy: held.box!.y - 300 };
    const state: LabelState = { dot: ON, name: ON, place: (k) => (k === held.key ? place : undefined) };
    expect(layoutCityLabels(two, [0, 1], cam, geo, 800, 600, measure, state, [marker, wall])[0]).toMatchObject({ side: 10 });
    expect(layoutCityLabels([two[0]!, { ...two[1]!, capital: false }], [0, 1], cam, geo, 800, 600, measure, state, [marker, wall])[0]).toMatchObject({ side: 9 });
  });

  it('counters all around, further than a name reaches: it is left out', () => {
    // A block of counters 200 px wide and 120 high on the dot (80 until PLAN 7.4f30: a capital,
    // as this one is, reaches 1.6 times as far, and found room 38 px below an 80 px block).
    const wall = [{ x: 300, y: 240, w: 200, h: 120 }];
    const p = lay(wall);
    expect(p.nameAlpha).toBe(0);
    expect(p.box).toBeUndefined();
    expect(NAME_REACH_PX.side).toBeLessThan(100);
  });

  // PLAN 7.4f30: a capital's name reaches CAPITAL_REACH times further past what is in the way (its
  // flag marks the dot, and the garrisons stand round it: Warsaw's name was left out at 1000 m/px).
  it('a capital reaches further past a block on its dot than a town does', () => {
    // 100 px wide and 80 high on the dot: past it the letters stand some 47 px from the place
    // beside the dot, beyond a town's 40 and within a capital's 64.
    const block = [{ x: 350, y: 260, w: 100, h: 80 }];
    const capital = lay(block);
    expect(capital.nameAlpha).toBe(1);
    expect([8, 9, 10]).toContain(capital.side);
    expect(hit(letters(capital), block[0]!)).toBe(false);
    const asTown = layoutCityLabels([{ ...town[0]!, capital: false, size: 5 }], [0], cam, geo, 800, 600, measure, { dot: OFF, name: OFF }, block)[0]!;
    expect(asTown.nameAlpha).toBe(0);
    expect(NAME_REACH_PX.side * CAPITAL_REACH).toBeGreaterThan(47);
  });

  it('a name on screen keeps its place to the pixel while that place is free, though a place it prefers is free too', () => {
    // It stood past a counter that has gone since: 30 px to the right of where it would stand now.
    const place = { side: 8, dx: alone.box!.x - 400 + 30, dy: alone.box!.y - 300 };
    const p = lay([], { dot: ON, name: ON, place: () => place });
    expect(p).toMatchObject({ nameAlpha: 1, side: 8 });
    expect(p.box!.x).toBeCloseTo(alone.box!.x + 30, 9);
  });

  it('when something comes to stand on it, it takes the first free place at once; with none, it goes out where it stood', () => {
    const place = { side: 0, dx: alone.box!.x - 400, dy: alone.box!.y - 300 };
    const counter = counterAt(412, 293);
    // (The layer cross-fades: what showed at the old place goes out there.)
    expect(lay([counter], { dot: ON, name: ON, place: () => place })).toMatchObject({ nameAlpha: 1, side: 1 });
    // A wall past a capital's reach (CAPITAL_REACH): no place is free.
    const going = lay([{ x: 300, y: 240, w: 200, h: 120 }], { dot: ON, name: ON, place: () => place });
    expect(going.nameAlpha).toBe(0);
    expect(going.box).toEqual(alone.box);
  });

  it('in a pinch (ADR-1249) a name shown keeps its place though something comes to stand on it', () => {
    const place = { side: 0, dx: alone.box!.x - 400, dy: alone.box!.y - 300 };
    const counter = counterAt(412, 293);
    const p = lay([counter], { dot: ON, name: ON, place: () => place, hold: true });
    expect(p).toMatchObject({ nameAlpha: 1, side: 0 });
    expect(p.box).toEqual(alone.box);
  });

  it('a new place needs room to spare; a place held only has to be untouched', () => {
    // A counter whose left edge is 1 px from the letters of the name to the right of the dot.
    const text = nameTextBox(alone.box!);
    const counter = counterAt(text.x + text.w + 1, 293);
    expect(NAME_CLEAR_PX).toBeGreaterThan(1);
    // Not taken as a new place...
    expect(lay([counter]).side).not.toBe(0);
    // ...and kept by a name that stands there: a counter that moves by a pixel moves no name.
    const place = { side: 0, dx: alone.box!.x - 400, dy: alone.box!.y - 300 };
    expect(lay([counter], { dot: ON, name: ON, place: () => place })).toMatchObject({ nameAlpha: 1, side: 0, box: alone.box });
  });

  it('a flag by a pixel on the box of a name is not on its letters', () => {
    // A capital's own flag: 24 × 16, its foot 8 px above the dot, with a frame of 1 px.
    const flag = { x: 400 - 12 - 1, y: 300 - 24 - 1, w: 26, h: 18 };
    expect(hit(alone.box!, flag)).toBe(true);
    expect(lay([flag])).toMatchObject({ nameAlpha: 1, side: 0 });
  });
});

// PLAN 7.4f41 (a line of PLAN 7.4's "seam of the looping map"): the two copies of a city either
// side of the seam had one place. With something on one copy's place beside the dot and not on
// the other's, each frame each copy wrote its own place there and the other took it for a move:
// the name went out and came in again, and the layer never came to rest. Each copy has its place.
describe('the copies of a city either side of the seam (PLAN 7.4f41)', () => {
  /** A canvas that draws nothing and measures a letter as 7 px. */
  const stubCanvas = (w: number, h: number): HTMLCanvasElement => {
    const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? (t: string) => ({ width: t.length * 7 }) : () => {}), set: () => true });
    return { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
  };
  it('one copy with a marker on its place beside the dot, the other free: each keeps its place, and the layer rests', () => {
    // A map 100 cells wide that loops, at 10 px a cell: the world is 1,000 px, the view 1,600.
    const geo = { w: 100, h: 50, kmPerCell: 1, wrapX: true };
    const layer = new CityLabelLayer(stubCanvas(1600, 400), geo);
    layer.setCities([{ name: 'Seamton', x: 20, y: 25, size: 5, capital: true }]);
    const cam = { cx: 70, cy: 25, scale: 10 }; // the city at x 300 and 1,300 px
    const [a, b] = [300, 1300];
    // A marker on the copy at 300's place to the right of its dot.
    const marker = { x: a + 6, y: 190, w: 26, h: 29, clear: 2 };
    let busy = 0;
    let sides = '';
    for (let k = 0; k < 40; k++) {
      const now = 1000 + k * 50;
      layer.draw(cam, 1, now, [marker]);
      if (k > 10 && layer.animating(now)) busy++;
      sides = layer.lastPlaced.filter((p) => !p.ghost).map((p) => `${Math.round(p.sx)}:${p.side}`).sort().join(' ');
    }
    // Both copies drawn, at their own places: the one with the marker beside it on its left (1).
    expect(sides).toBe(`${b}:0 ${a}:1`);
    expect(busy, 'frames after the first half second with the layer still animating').toBe(0);
  });
});

// PLAN 7.4f42: a city just west of the seam, the view's left edge just east of it: its name, to
// the right of its dot, reaches over the seam into the view. The layout took the copies whose map
// meets the view only, and the name came in once the view's edge had crossed the seam.
describe('a name by the seam (PLAN 7.4f42)', () => {
  it('is laid out where it reaches over the seam into the view', () => {
    const geo = { w: 100, h: 50, kmPerCell: 1, wrapX: true };
    const scale = 40; // 25 m/px: every name is wanted
    const city: CityPoint = { name: 'Seamton', x: 99.7, y: 25, size: 5, capital: false };
    // The view's left edge 5 px east of the seam (x 100, as 0 of the next copy).
    const cam = { cx: 5 / scale + 800 / scale, cy: 25, scale };
    const OFF: SwitchState<number> = { held: () => false, visible: () => false };
    const placed = layoutCityLabels([city], [0], cam, geo, 1600, 900, (t, px) => t.length * px * 0.55, { dot: OFF, name: OFF });
    const named = placed.filter((p) => p.nameAlpha > 0 && p.box);
    expect(named.length).toBe(1);
    const box = named[0]!.box!;
    // Its dot 17 px west of the view, its name over the edge into it.
    expect(named[0]!.sx).toBeLessThan(0);
    expect(box.x + box.w).toBeGreaterThan(0);
  });
});

// ROADMAP R84i (critic run 69's R69-N6): a city founded and undone gives the layer a new list twice. The list forgot every
// name's place, and a name kept beside the dot where something had stood took the first place again (Warsaw's, under
// the ranking box). The cities a new list shares with the last keep their names' places and their fades.
describe('a new list of cities (ROADMAP R84i)', () => {
  const stubCanvas = (w: number, h: number): HTMLCanvasElement => {
    const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? (t: string) => ({ width: t.length * 7 }) : () => {}), set: () => true });
    return { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
  };
  it('keeps the place a name holds, through a city added and taken away', () => {
    const geo = { w: 100, h: 50, kmPerCell: 1, wrapX: false };
    const layer = new CityLabelLayer(stubCanvas(1000, 500), geo);
    const city: CityPoint = { name: 'Warsaw', x: 50, y: 25, size: 5, capital: true };
    layer.setCities([city]);
    const cam = { cx: 50, cy: 25, scale: 10 }; // the city at 500, 250
    const side = (): number | undefined => layer.lastPlaced.find((p) => !p.ghost && layer.city(p.index).name === 'Warsaw')?.side;
    let now = 1000;
    const frames = (obstacles: { x: number; y: number; w: number; h: number; clear: number }[] = []): void => {
      for (let k = 0; k < 20; k++) layer.draw(cam, 1, (now += 50), obstacles);
    };
    // Something on its first place: it takes another, and keeps it once that is gone.
    frames([{ x: 506, y: 240, w: 26, h: 29, clear: 2 }]);
    const held = side();
    expect(held).not.toBe(0);
    frames();
    expect(side()).toBe(held);
    // A town founded before it in the list, then taken away: the name stays where it was.
    const town: CityPoint = { name: 'New Town', x: 20, y: 10, size: 1, capital: false };
    layer.setCities([town, city]);
    frames();
    expect(side()).toBe(held);
    layer.setCities([city]);
    frames();
    expect(side()).toBe(held);
  });

  // ROADMAP R458 (found by labelFades1938): the dot is smaller and fainter by as much as its name is out (R446); a name
  // that took another place comes in there from nothing, and its dot shrank in one frame, though the name still showed.
  it("a name that takes another place leaves its town's dot as it was", () => {
    const geo = { w: 100, h: 50, kmPerCell: 1, wrapX: false };
    const layer = new CityLabelLayer(stubCanvas(1000, 500), geo);
    layer.setCities([{ name: 'Radom', x: 50, y: 25, size: 5, capital: false }]);
    const cam = { cx: 50, cy: 25, scale: 10 };
    const dot = (): number[] => layer.lastPlaced.filter((p) => !p.ghost).flatMap((p) => [p.drawnR!, p.drawnAlpha!]);
    let now = 1000;
    for (let k = 0; k < 20; k++) layer.draw(cam, 1, (now += 50));
    const [r, alpha] = dot();
    expect(alpha).toBe(1);
    let ghosts = 0;
    for (let k = 0; k < 30; k++) {
      layer.draw(cam, 1, (now += 16), [{ x: 506, y: 240, w: 26, h: 29, clear: 2 }]);
      ghosts += layer.lastPlaced.filter((p) => p.ghost).length;
      expect(dot()[0]).toBeCloseTo(r!, 6);
      expect(dot()[1]).toBeCloseTo(1, 6);
    }
    expect(ghosts, 'the name went out where it stood').toBeGreaterThan(5);
  });

  it("an Undo's recall puts the names back where they stood as the act began, the city razed and back", () => {
    const geo = { w: 100, h: 50, kmPerCell: 1, wrapX: false };
    const layer = new CityLabelLayer(stubCanvas(1000, 500), geo);
    const city: CityPoint = { id: 7, name: 'Warsaw', x: 50, y: 25, size: 5, capital: true };
    const other: CityPoint = { id: 8, name: 'Łódź', x: 30, y: 30, size: 4, capital: false };
    layer.setCities([other, city]);
    const cam = { cx: 50, cy: 25, scale: 10 };
    const label = (): { side?: number; nameAlpha: number } | undefined => layer.lastPlaced.find((p) => !p.ghost && layer.city(p.index).name === 'Warsaw');
    let now = 1000;
    const frames = (obstacles: { x: number; y: number; w: number; h: number; clear: number }[] = []): void => {
      for (let k = 0; k < 20; k++) layer.draw(cam, 1, (now += 50), obstacles);
    };
    frames([{ x: 506, y: 240, w: 26, h: 29, clear: 2 }]);
    frames();
    const held = label()!.side;
    expect(held).not.toBe(0);
    // The act: Warsaw razed. Its Undo: the world's list as before comes after the recall.
    const m = layer.memory();
    layer.setCities([other]);
    frames();
    layer.recall(m);
    layer.setCities([other, city]);
    layer.draw(cam, 1, (now += 50));
    // At once at its place and shown whole: no fade in.
    expect(label()).toMatchObject({ side: held, nameAlpha: 1 });
  });
});
