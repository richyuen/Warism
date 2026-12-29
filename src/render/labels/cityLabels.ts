/**
 * City dots and names (PLAN 1.5, SPEC §8): dots from T0, names coming in through T1
 * (300–2000 m/px), bigger cities and capitals first. Drawn on a Canvas2D overlay above the
 * WebGL map: point labels need crisp text in any script, and a few hundred visible labels cost
 * well under a millisecond. Curved nation names (MSDF) are a separate layer (PLAN 1.29).
 *
 * `layoutCityLabels` is pure (DOM-free, unit-tested): what is wanted at a zoom, and greedy
 * collision in priority order (capitals, then size, then list order).
 *
 * A name stands by its dot, at the first place where nothing is on it (PLAN 2.7r): no name
 * placed before it, and none of the frame's obstacles: the unit layer that is shown (the T0
 * counters, or the T1 markers: PLAN 2.7u) and the capital flags. With no place free it is left
 * out. Nor does it stand on another capital's dot, or past one (ROADMAP R533): where the small states of 1848 lie,
 * Kassel's name was at Arolsen's dot and Arolsen's at Kassel's.
 * - It keeps its place, to the pixel, as an offset from its dot, for as long as nothing stands
 *   on it: it does not follow a counter, and a place it would prefer coming free does not move
 *   it.
 * - A new place must be clear of an obstacle by that obstacle's clearance; a place held only
 *   has to be untouched. So a counter that moves by a pixel moves no name.
 * - When something does come to stand on it, it takes the first free place at once, and the
 *   layer cross-fades: what showed at the old place goes out there while the name comes in at
 *   the new one. A name never jumps.
 *
 * A dot or a name is a state, not a function of the zoom (PLAN 2.7d): it comes in when the zoom
 * reaches its limit, goes out above the limit × ZOOM_HYSTERESIS, and a change is a fade over
 * FADE_MS of real time, the same when a name appears because its neighbour made room. At rest
 * every dot and name is in full or absent. The layer holds the states.
 */
import { itemOffsets, worldToScreen, type Camera, type MapGeometry } from '../camera';
import { FADE_MS, progress, running, smooth, SwitchBank, ZOOM_HYSTERESIS, type SwitchState } from '../timing';
import { CITY_WEIGHT, MAP_FONT } from './fonts';
import type { FortMark } from '../../shared/protocol';
import { starPath } from '../units/sieges';

export interface CityPoint {
  /** The sim's city id, when it has one: with the name, what makes it the same city in a new list (R84i). */
  id?: number;
  name: string;
  /** Position in cells (fractional). */
  x: number;
  y: number;
  /** 1 (town) … 5 (metropolis). */
  size: number;
  capital: boolean;
  /** The fortress it is (ROADMAP R528): a star at its dot; its number, its own men and the days it holds out. */
  fort?: FortMark;
  /** It is besieged (`CityLabelLayer.setBesieged`). */
  besieged?: boolean;
}

export interface PlacedLabel {
  index: number;
  /** Its name's state: the city and the copy of the map it is on (`nameKey`). */
  key: number;
  /** Dot centre, CSS px. */
  sx: number;
  sy: number;
  dotR: number;
  /** From the layout: 1 wanted, 0 not. From the layer (`lastPlaced`): the opacity drawn. */
  dotAlpha: number;
  /** The same for the name (0 = dot only). */
  nameAlpha: number;
  fontPx: number;
  /** From the layer: the dot as it was drawn (`dotLook`): its radius, CSS px, and its opacity. */
  drawnR?: number;
  drawnAlpha?: number;
  /** Name box (CSS px), when the name is shown or still fading out, and which of the places it is (`NAME_SIDES`). */
  box?: { x: number; y: number; w: number; h: number };
  side?: number;
  /** From the layer: this is what still shows of a name at the place it has left (no dot; `nameAlpha` on its way to 0). */
  ghost?: boolean;
}

/**
 * The key of city `index`'s name on the copy of the map `off` cells over (PLAN 7.4f41): each copy's
 * name has its own place. The two copies either side of the seam of a looping map had one: each
 * frame each copy wrote its own there, and the other took it for a move, so with both laid out
 * the layer never rested. The switch, on or off, stays the city's. A map that does not loop has
 * the one copy, k = 0.
 */
export function nameKey(index: number, off: number, w: number): number {
  return index * 64 + Math.round(off / w) + 32;
}

/** Where a name stands: which of the places, and its box's corner as an offset from the dot, px. */
export interface NamePlace {
  side: number;
  dx: number;
  dy: number;
}

/**
 * The places around its dot a name can stand at, in the order they are tried:
 * - beside the dot: right (0), left (1), below right (2), below left (3), below (4);
 * - past what is in the way: to the right (8), to the left (9) or below (10) of the counter,
 *   marker or flag that stands on the place beside the dot, as near as that leaves room, and no
 *   further from the dot than `NAME_REACH_PX`. A counter mostly stands on its nation's capital;
 * - above: right (5), left (6), centred (7). A capital's flag stands above its dot, so these
 *   come last.
 */
export const NAME_SIDES = [0, 1, 2, 3, 4, 8, 9, 10, 5, 6, 7] as const;
/** How far from its dot a name may stand when it is past something, to the side and below: beyond that it is no longer that dot's name. */
export const NAME_REACH_PX = { side: 40, below: 26 } as const;
/**
 * A capital's name may stand this many times further (PLAN 7.4f30): its flag marks the dot, and
 * the garrisons stand round it. At the 1938 start Prague's name was left out at 1800 m/px and
 * Warsaw's at 1000, every place within the reach under a marker.
 */
export const CAPITAL_REACH = 1.6;
/** How far a name keeps from another capital's dot, CSS px. */
export const SEAT_PX = 2;
/** The clearance the view gives the counters and the markers (`NameObstacle.clear`): a counter's box moves by a pixel with its number and with the camera, a marker's with its army. */
export const NAME_CLEAR_PX = 2;

/**
 * Metres per CSS px at which a city's dot / name comes in; it goes out above this ×
 * ZOOM_HYSTERESIS. (It used to start a fade by zoom here that was complete at 0.7 × this.)
 */
export function dotMaxMPerPx(c: CityPoint): number {
  return c.capital ? Infinity : Math.max([0, 1500, 3000, 6000, 12000, Infinity][c.size]!, c.besieged ? SIEGE_AT.dot : c.fort ? FORT_AT.dot : 0);
}
export function nameMaxMPerPx(c: CityPoint): number {
  return c.capital ? 5000 : Math.max([0, 450, 800, 1400, 2000, 3500][c.size]!, c.besieged ? SIEGE_AT.name : c.fort ? FORT_AT.name : 0);
}
/** A fortress's dot and name come in from this far off at the least (ROADMAP R528), and those of one that is besieged. */
export const FORT_AT = { dot: 3000, name: 800 } as const;
export const SIEGE_AT = { dot: 12000, name: 3500 } as const;
/** How far beyond its dot a fortress's star reaches, CSS px. */
export const STAR_PX = 3.5;

/**
 * Whether a dot or a name with `limit` is wanted at `mPerPx`; `held`: it is on now. The bound is
 * in, as the tiers' are (PLAN 7.4f22): at exactly 2000 m/px the T1 markers were on and the names
 * of size 4, whose limit it is, off.
 */
export function wanted(mPerPx: number, limit: number, held: boolean): boolean {
  return mPerPx <= limit * (held ? ZOOM_HYSTERESIS : 1);
}

export function fontPxFor(c: CityPoint): number {
  return 10 + c.size + (c.capital ? 2 : 0);
}

const PAD = 2;

/**
 * Where the letters of a name are, inside its box: the box has the padding and the line spacing
 * that keep two names apart; what stands on a name is judged by the letters (PLAN 2.7r).
 */
export function nameTextBox(box: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
  return { x: box.x + PAD, y: box.y + box.h / 6, w: box.w - PAD * 2, h: (box.h * 2) / 3 };
}

/** What the layer knows of each city's dot and name from the frames before (none: a layout at rest). */
export interface LabelState {
  dot: SwitchState<number>;
  name: SwitchState<number>;
  /** Where a city's name was last placed (asked for a name that is still on screen). */
  place?(index: number): NamePlace | undefined;
  /**
   * The fingers pinch (ADR-1249): a dot or a name the layer knows stays as it is, on or off, whatever the zoom wants,
   * and a name shown keeps its place beside its dot though something now stands on it. A city new to the layer (come
   * into the view at its edge) is placed by the zoom, as a pan places it. The frame after the lift asks the zoom again.
   */
  hold?: boolean;
}

/** The dot of a town whose name is not drawn (ROADMAP R446): its radius and its opacity against a named town's. */
export const UNNAMED_DOT = { r: 0.7, alpha: 0.55 } as const;

/**
 * A dot of radius `dotR` as it is drawn with `named` of its name showing (0 none, 1 all of it; a capital's always
 * 1): its radius and its share of the dot's opacity. Thirty white dots and nine names read as noise; the dots with
 * no name step back, and each still has its name under the pointer (`dotAt`, which keeps the dot's full reach).
 */
export function dotLook(dotR: number, named: number): [number, number] {
  const k = Math.min(1, Math.max(0, named));
  return [dotR * (UNNAMED_DOT.r + (1 - UNNAMED_DOT.r) * k), UNNAMED_DOT.alpha + (1 - UNNAMED_DOT.alpha) * k];
}

type Box = { x: number; y: number; w: number; h: number };
/**
 * What a name keeps clear of. `clear`: how far from it the letters of a name must be for the
 * name to take a place (a place held only has to be untouched): for a thing that moves by a
 * pixel now and then, so that it moves no name when it does.
 */
export type NameObstacle = Box & { clear?: number };
const touching = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** The obstacle that the letters of a name in `box` touch, or (a place to be taken: `taking`) come nearer than its clearance. */
const near = (box: Box, obstacles: readonly NameObstacle[], taking: boolean): NameObstacle | undefined => {
  const t = nameTextBox(box);
  return obstacles.find((o) => {
    const m = taking ? (o.clear ?? 0) : 0;
    return touching({ x: t.x - m, y: t.y - m, w: t.w + m * 2, h: t.h + m * 2 }, o);
  });
};

/**
 * The box of a name `w` × `h` at place `side` of a dot of radius `dotR` at (`sx`, `sy`). The
 * places past what is in the way (8–10) depend on the `obstacles`: null when there is no room
 * within reach.
 */
function nameBox(side: number, sx: number, sy: number, dotR: number, w: number, h: number, obstacles: readonly NameObstacle[], reach = 1): Box | null {
  const right = sx + dotR + 3;
  const left = sx - dotR - 3 - w;
  const below = sy + dotR + 2;
  const above = sy - dotR - 2 - h;
  if (side === 0) return { x: right, y: sy - h / 2, w, h };
  if (side === 1) return { x: left, y: sy - h / 2, w, h };
  if (side === 2) return { x: right - 3, y: below - 2, w, h };
  if (side === 3) return { x: left + 3, y: below - 2, w, h };
  if (side === 4) return { x: sx - w / 2, y: below, w, h };
  if (side === 5) return { x: right - 3, y: above + 2, w, h };
  if (side === 6) return { x: left + 3, y: above + 2, w, h };
  if (side === 7) return { x: sx - w / 2, y: above, w, h };
  // Past what stands on the place beside the dot: the letters begin a pixel more than its clearance after it.
  let box: Box = side === 8 ? { x: right, y: sy - h / 2, w, h } : side === 9 ? { x: left, y: sy - h / 2, w, h } : { x: sx - w / 2, y: below, w, h };
  for (let tries = 0; tries < 4 * reach; tries++) {
    const o = near(box, obstacles, true);
    if (!o) return box;
    const gap = (o.clear ?? 0) + 1;
    if (side === 8) box = { ...box, x: o.x + o.w + gap - PAD };
    else if (side === 9) box = { ...box, x: o.x - gap + PAD - w };
    else box = { ...box, y: o.y + o.h + gap - h / 6 };
    if (side === 8 ? box.x - right > NAME_REACH_PX.side * reach : side === 9 ? left - box.x > NAME_REACH_PX.side * reach : box.y - below > NAME_REACH_PX.below * reach) return null;
  }
  return null;
}
const OFF: SwitchState<number> = { held: () => false, visible: () => false };
const AT_REST: LabelState = { dot: OFF, name: OFF };

export function layoutCityLabels(
  cities: readonly CityPoint[],
  order: readonly number[],
  cam: Camera,
  geo: MapGeometry,
  viewW: number,
  viewH: number,
  measure: (text: string, fontPx: number) => number,
  state: LabelState = AT_REST,
  /** What a name must not stand under, CSS px: the boxes of the unit layer that is shown (T0 counters or T1 markers) and the capital flags of this frame. */
  obstacles: readonly NameObstacle[] = [],
): PlacedLabel[] {
  const mPerPx = (geo.kmPerCell * 1000) / cam.scale;
  const out: PlacedLabel[] = [];
  const boxes: { x: number; y: number; w: number; h: number }[] = [];
  // The copies within ITEM_MARGIN_PX of the view (PLAN 7.4f42): a name beside a dot just past the
  // seam reaches over it into the view. Each copy has its place (`nameKey`).
  const offsets = itemOffsets(cam, geo, viewW);
  const inView = (sx: number, sy: number): boolean => sx >= -200 && sx <= viewW + 200 && sy >= -40 && sy <= viewH + 40;
  // The capitals' dots, which come first in the order.
  const seats: { i: number; x: number; y: number }[] = [];
  for (const i of order) {
    if (!cities[i]!.capital) break;
    for (const off of offsets) {
      const [x, y] = worldToScreen(cam, cities[i]!.x + off, cities[i]!.y, viewW, viewH);
      if (inView(x, y)) seats.push({ i, x, y });
    }
  }
  /** Whether another capital's dot is in the box round the dot of `i` at (`sx`, `sy`) and its name: under the name, or between the two. */
  const crosses = (i: number, sx: number, sy: number, b: Box): boolean =>
    seats.some((s) => s.i !== i && s.x > Math.min(sx, b.x) - SEAT_PX && s.x < Math.max(sx, b.x + b.w) + SEAT_PX && s.y > Math.min(sy, b.y) - SEAT_PX && s.y < Math.max(sy, b.y + b.h) + SEAT_PX);
  for (const i of order) {
    const c = cities[i]!;
    // A city with no copy in view places nothing and is told nothing (ADR-1252): the rest of the loop is skipped for it.
    // Asked first, it spares the state's lookups of the thousands of cities off a phone's view in every frame.
    if (!offsets.some((off) => inView(...worldToScreen(cam, c.x + off, c.y, viewW, viewH)))) continue;
    // In a pinch what the layer knows is kept (`LabelState.hold`).
    const kept = (s: SwitchState<number>, want: () => boolean): boolean => (state.hold && s.known?.(i) ? s.held(i) : want());
    const dot = kept(state.dot, () => wanted(mPerPx, dotMaxMPerPx(c), state.dot.held(i)));
    const lingers = state.dot.visible(i) || state.name.visible(i);
    if (!dot && !lingers) {
      if (state.dot.hidden || state.name.hidden) {
        state.dot.hidden?.(i);
        state.name.hidden?.(i);
      }
      continue;
    }
    const name = dot && kept(state.name, () => wanted(mPerPx, nameMaxMPerPx(c), state.name.held(i)));
    const dotR = (c.capital ? 3 : 1.5 + 0.35 * c.size) * Math.min(1.6, Math.max(0.8, Math.sqrt(cam.scale / 8)));
    for (const off of offsets) {
      const [sx, sy] = worldToScreen(cam, c.x + off, c.y, viewW, viewH);
      if (!inView(sx, sy)) continue;
      const fontPx = fontPxFor(c);
      const key = nameKey(i, off, geo.w);
      const placed: PlacedLabel = { index: i, key, sx, sy, dotR, dotAlpha: dot ? 1 : 0, nameAlpha: 0, fontPx };
      if (name || lingers) {
        const w = measure(c.name, fontPx) + PAD * 2;
        const h = fontPx * 1.2;
        // A name on screen has its place, and keeps it while nothing stands on it. Otherwise it
        // takes the first place that is clear.
        const place = state.name.visible(i) ? state.place?.(key) : undefined;
        const at = (side: number): Box | null => nameBox(side, sx, sy, dotR, w, h, obstacles, c.capital ? CAPITAL_REACH : 1);
        const free = (box: Box | null, taking: boolean): box is Box => box !== null && !boxes.some((b) => touching(b, box)) && !near(box, obstacles, taking) && !crosses(i, sx, sy, box);
        const held: Box | null = place ? { x: sx + place.dx, y: sy + place.dy, w, h } : null;
        let side: number | undefined;
        let box: Box | null = null;
        if (name && place && (state.hold || free(held, false))) [side, box] = [place.side, held];
        else if (name) {
          side = NAME_SIDES.find((k) => free(at(k), true));
          box = side === undefined ? null : at(side);
        }
        if (box && side !== undefined) {
          boxes.push(box);
          placed.nameAlpha = 1;
          placed.box = box;
          placed.side = side;
        } else if (lingers) {
          // Where its name fades out.
          placed.side = place?.side ?? 0;
          placed.box = held ?? at(0)!;
        }
      }
      out.push(placed);
    }
  }
  return out;
}

/** Priority order: capitals first, then the besieged, then by size (desc), then list order. */
export function priorityOrder(cities: readonly CityPoint[]): number[] {
  return cities.map((_, i) => i).sort((a, b) => {
    const ca = cities[a]!;
    const cb = cities[b]!;
    return Number(cb.capital) - Number(ca.capital) || Number(cb.besieged ?? false) - Number(ca.besieged ?? false) || cb.size - ca.size || a - b;
  });
}

/** Draws the layout on a 2D canvas that overlays the map canvas. */
/** What makes a city the same in a new list (R84i): its id and name, or its name and place. */
const cityId = (c: CityPoint): string => (c.id !== undefined ? `${c.id}|${c.name}` : `${c.name}|${c.x}|${c.y}`);

/** The layer's labels as they stand (`CityLabelLayer.memory`, R84i): each city's dot and name on or off, and its name's place. */
export interface LabelMemory {
  ids: string[];
  dots: Map<number, boolean>;
  names: Map<number, boolean>;
  places: Map<number, NamePlace>;
}

export class CityLabelLayer {
  private readonly ctx: CanvasRenderingContext2D;
  private cities: CityPoint[] = [];
  private order: number[] = [];
  private readonly widths = new Map<string, number>();
  /** Each city's dot and name: on or off, and the fade of a change. */
  private readonly dots = new SwitchBank<number>();
  private readonly names = new SwitchBank<number>();
  /** Where each city's name was last placed, by `nameKey`. */
  private readonly places = new Map<number, NamePlace>();
  /** What still shows of names at places they have left: going out there, from the opacity they had. */
  private ghosts: { index: number; key: number; dx: number; dy: number; w: number; h: number; from: number; start: number }[] = [];
  /** The fingers pinch (`LabelState.hold`, ADR-1249): the dots and the names stay as they are until the lift. */
  hold = false;
  /** Labels placed by the last draw, with the opacities drawn (tests and stats). */
  lastPlaced: PlacedLabel[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly geo: MapGeometry,
  ) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** The city of a placed label's `index`. */
  city(index: number): CityPoint {
    return this.cities[index]!;
  }

  /**
   * The city whose dot, as last drawn, is under CSS px (`sx`, `sy`), within `slack` px of its
   * edge, or null (PLAN 7.4f13: the tooltip names it). Only a dot drawn at more than half.
   */
  dotAt(sx: number, sy: number, slack = 4): CityPoint | null {
    let best: CityPoint | null = null;
    let bestD = Infinity;
    for (const p of this.lastPlaced) {
      if (p.ghost || p.dotAlpha < 0.5) continue;
      const d = Math.hypot(p.sx - sx, p.sy - sy);
      if (d <= p.dotR + slack && d < bestD) {
        bestD = d;
        best = this.cities[p.index] ?? null;
      }
    }
    return best;
  }

  /** A memory `recall` gave, put back again on the next list (the Undo's world's, which comes after it). */
  private pending: LabelMemory | null = null;

  /**
   * A new list keeps for each city it shares with the last its dot's and name's state and its name's place (R84i,
   * critic run 69's R69-N6: a city founded and undone, the list changed twice, and Warsaw's name lost the place it held
   * beside the ranking box for the first, under it). After a `recall`: the memory, on this list.
   */
  setCities(cities: CityPoint[]): void {
    const memory = this.pending ?? this.memory();
    this.pending = null;
    this.cities = cities;
    this.forts = cities.filter((c) => c.fort !== undefined);
    for (const c of this.forts) c.besieged = this.sieges.has(c.fort!.id);
    this.order = priorityOrder(cities);
    this.put(memory);
  }

  /** The points of the list that are fortresses (ROADMAP R528), and the numbers of those besieged. */
  private forts: CityPoint[] = [];
  private sieges: ReadonlySet<number> = new Set();

  /** The fortresses besieged now, by number: their dots and names are seen from farther off, and their names go before others'. */
  setBesieged(sieges: ReadonlySet<number>): void {
    this.sieges = sieges;
    let changed = false;
    for (const c of this.forts) {
      const now = sieges.has(c.fort!.id);
      if (now === c.besieged) continue;
      c.besieged = now;
      changed = true;
    }
    if (changed) this.order = priorityOrder(this.cities);
  }

  /** The point of fortress `id`, or null. */
  fort(id: number): CityPoint | null {
    return this.forts.find((c) => c.fort!.id === id) ?? null;
  }

  /** The labels as they stand (R84i: taken as a God Mode act begins). */
  memory(): LabelMemory {
    this.pending = null;
    return { ids: this.cities.map(cityId), dots: this.dots.snapshot(), names: this.names.snapshot(), places: new Map(this.places) };
  }

  /**
   * The labels as `memory` took them (R84i: an Undo's, the act's): each city of the memory in the list now, and in the
   * next list if one comes first, its dot and name at their states then with no fade, its name at its place then.
   */
  recall(m: LabelMemory): void {
    this.put(m);
    this.pending = m;
  }

  private put(m: LabelMemory): void {
    const now = new Map<string, number>();
    this.cities.forEach((c, i) => now.set(cityId(c), i));
    const to = new Map<number, number>();
    m.ids.forEach((id, i) => {
      const j = now.get(id);
      if (j !== undefined) to.set(i, j);
    });
    const remap = <V>(from: ReadonlyMap<number, V>, key: (k: number) => number | undefined): Map<number, V> => {
      const out = new Map<number, V>();
      for (const [k, v] of from) {
        const j = key(k);
        if (j !== undefined) out.set(j, v);
      }
      return out;
    };
    this.dots.recall(remap(m.dots, (i) => to.get(i)));
    this.names.recall(remap(m.names, (i) => to.get(i)));
    // `nameKey`: the city's index × 64 and its copy of the map.
    const places = remap(m.places, (k) => {
      const j = to.get(Math.floor(k / 64));
      return j === undefined ? undefined : j * 64 + (k % 64);
    });
    this.places.clear();
    for (const [k, p] of places) this.places.set(k, p);
    this.ghosts = [];
  }

  /** True while a dot or a name fades (the view keeps redrawing). */
  animating(now: number): boolean {
    return this.dots.animating(now) || this.names.animating(now) || this.ghosts.some((g) => running(now, g.start, FADE_MS));
  }

  /** The font's face has come (PLAN 7.4e): the widths measured with the fallback's are dropped. */
  fontLoaded(): void {
    this.widths.clear();
  }

  private measure = (text: string, fontPx: number): number => {
    const key = `${fontPx}|${text}`;
    let w = this.widths.get(key);
    if (w === undefined) {
      this.ctx.font = `${CITY_WEIGHT} ${fontPx}px ${MAP_FONT}`;
      w = this.ctx.measureText(text).width;
      this.widths.set(key, w);
    }
    return w;
  };

  /**
   * `obstacles`: what the names keep clear of in this frame (see `layoutCityLabels`).
   * `under`: draws what lies on this canvas below the dots and the names (the nation names:
   * PLAN 2.7t), in CSS px.
   */
  draw(cam: Camera, dpr: number, now = performance.now(), obstacles: readonly NameObstacle[] = [], under?: (ctx: CanvasRenderingContext2D) => void): void {
    const { canvas, ctx } = this;
    const viewW = canvas.clientWidth;
    const viewH = canvas.clientHeight;
    if (canvas.width !== Math.round(viewW * dpr) || canvas.height !== Math.round(viewH * dpr)) {
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);
    if (under) {
      ctx.save();
      under(ctx);
      ctx.restore();
    }
    const { dots, names } = this;
    const nameState = names.frame(now);
    const placed = layoutCityLabels(this.cities, this.order, cam, this.geo, viewW, viewH, this.measure, { dot: dots.frame(now), name: nameState, place: (k) => this.places.get(k), hold: this.hold }, obstacles);
    const moved = new Set<number>();
    const at = new Map<number, PlacedLabel>();
    for (const p of placed) {
      at.set(p.key, p);
      p.dotAlpha = dots.value(p.index, p.dotAlpha > 0);
      const want = p.nameAlpha > 0;
      if (want && p.box && p.side !== undefined) {
        const place = { side: p.side, dx: p.box.x - p.sx, dy: p.box.y - p.sy };
        const was = this.places.get(p.key);
        // The name has taken another place while it showed: it goes out where it stood and comes
        // in where it stands now. Each copy of the map has its place (PLAN 7.4f41); the switch is
        // the city's, restarted once a frame.
        if (was && nameState.visible(p.index) && (Math.abs(was.dx - place.dx) > 0.01 || Math.abs(was.dy - place.dy) > 0.01)) {
          this.ghosts.push({ index: p.index, key: p.key, dx: was.dx, dy: was.dy, w: p.box.w, h: p.box.h, from: names.value(p.index, true), start: now });
          if (!moved.has(p.index)) names.restart(p.index);
          moved.add(p.index);
        }
        this.places.set(p.key, place);
      }
      p.nameAlpha = names.value(p.index, want);
    }
    dots.end();
    names.end();
    // What still shows at the places names have left, as labels of their own: a name only.
    this.ghosts = this.ghosts.filter((g) => progress(now, g.start, FADE_MS) < 1 && at.has(g.key));
    for (const g of this.ghosts) {
      const p = at.get(g.key)!;
      placed.push({ index: g.index, key: g.key, sx: p.sx, sy: p.sy, dotR: 0, dotAlpha: 0, nameAlpha: g.from * (1 - smooth(progress(now, g.start, FADE_MS))), fontPx: p.fontPx, box: { x: p.sx + g.dx, y: p.sy + g.dy, w: g.w, h: g.h }, ghost: true });
    }
    // How much of a name still shows at a place it has left: with what shows at its new one, the dot's (R446, `dotLook`).
    const leaving = new Map<number, number>();
    for (const p of placed) if (p.ghost) leaving.set(p.key, (leaving.get(p.key) ?? 0) + p.nameAlpha);
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of placed) {
      const c = this.cities[p.index]!;
      if (p.dotAlpha > 0) {
        // A town whose name is not drawn (ROADMAP R446): its dot smaller and fainter, by as much as its name is out.
        const [r, a] = dotLook(p.dotR, c.capital ? 1 : Math.min(1, p.nameAlpha + (leaving.get(p.key) ?? 0)));
        p.drawnR = r;
        p.drawnAlpha = p.dotAlpha * a;
        if (c.fort) {
          ctx.globalAlpha = p.dotAlpha;
          starPath(ctx, p.sx, p.sy, r + STAR_PX);
          ctx.fillStyle = '#e6d8b0';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#2a2118';
          ctx.stroke();
        }
        ctx.globalAlpha = p.drawnAlpha;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
        ctx.fillStyle = c.capital ? '#f4d35e' : '#f2f2f2';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#1a1a1a';
        ctx.stroke();
      }
      if (p.box && p.nameAlpha > 0) {
        ctx.globalAlpha = p.nameAlpha;
        ctx.font = `${CITY_WEIGHT} ${p.fontPx}px ${MAP_FONT}`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(15, 15, 20, 0.85)';
        const mid = p.box.y + p.box.h / 2;
        ctx.strokeText(c.name, p.box.x + PAD, mid);
        ctx.fillStyle = c.capital ? '#fff4c2' : '#f5f5f5';
        ctx.fillText(c.name, p.box.x + PAD, mid);
      }
    }
    ctx.globalAlpha = 1;
    this.lastPlaced = placed;
  }
}
