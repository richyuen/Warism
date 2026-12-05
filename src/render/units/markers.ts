/**
 * T1 operational markers (SPEC §8, PLAN 2.1): per formation a box with its type symbol, a flag
 * chip, under it a strength bar (ROADMAP R95; a pip for each of its elements until then, strength
 * / full template strength, while its elements are not in hand) and the strength number; an order
 * arrow to its march target; a red outline while engaged; crossed swords at Major Battles.
 * Markers of one nation that stand on each other are one marker (`markerStacks.ts`): the
 * strongest, with the men of all and "×n".
 * Drawn on a Canvas2D overlay between 300 and 2000 m/px, with a timed handover toward the T0
 * counters and one toward the T2 sprites (`handover.ts`).
 *
 * One truth: the number is the formation's sim strength (men), which the sim keeps equal to the
 * sum over its elements.
 */
import type { UnitSymbol } from '../../shared/protocol';
import { worldToScreen, itemOffsets, type Camera, type MapGeometry } from '../camera';
import { FADE_MS, smooth } from '../timing';
import type { StackedMarker } from './markerStacks';
import { drawBall2d, type Prop2d } from './ball2d';
import { UNIT_FONT } from '../labels/fonts';
import { HERO_SCALE } from './ballShader';
import { heroSideBounds, paintHeroIcon, SIDE_BALL_R, SIDE_CUT, sideAnchor } from './heroArt';

/** The ink of a retreat's badge on a T1 marker (PLAN 7.4g2). */
export const RETREAT_INK = '#f4a261';

export interface MarkerInput {
  id: number;
  nation: number;
  x: number;
  y: number;
  strength: number;
  full: number;
  symbol: UnitSymbol;
  engaged: boolean;
  /** On the retreat (PLAN 7.4g2): a badge on its box's corner, or on its stack's. */
  retreating?: boolean;
  /** Order target in cells, or null. */
  target: [number, number] | null;
  /**
   * A fleet's way left (PLAN 4.7d): the points its order line turns at, `x, y` in cells by
   * twos, the first where it stands; the line goes along them and not straight to `target`.
   */
  way?: ArrayLike<number> | null;
  /**
   * Its order drawn as the dashed line along its whole way (ROADMAP R89a): a fleet's, and that of a formation
   * picked or selected. A land formation's march is a movement arrow (`moveArrows`), drawn by the view.
   */
  wayShown?: boolean;
  /** A fleet: its order is never a movement arrow. */
  naval?: boolean;
  /** A hero's (PLAN 7.184b3): its marker HERO_SCALE × the others' about its place, never in a stack. */
  hero?: boolean;
  /** A hero's vehicle (`HERO_KINDS`, ROADMAP R288c): its picture in the box, for its arm's symbol or its ball's prop. */
  heroKind?: number;
  /** A hero's health 0..1 (ROADMAP R11): its number and bar read it, not its men, which stay whole. */
  health?: number;
}

/**
 * How far the markers are on their way into the T2 sprites (PLAN 2.7c): the box fades and
 * shrinks into the group while the strength bar and the number stay, then those go. All 1 at T1.
 */
export interface MarkerMorph {
  /** Opacity of the box (frame, fill, symbol, flag chip) and of the order arrows. */
  box: number;
  /** Scale of the box about its centre. */
  scale: number;
  /** Opacity of the strength bar and the number. */
  bar: number;
}
export const AT_REST: MarkerMorph = { box: 1, scale: 1, bar: 1 };

/**
 * The colour of the mark on the formation whose panel is open (PLAN 2.14f3): a frame around its
 * marker at T1 and around its tag at T2 and T3. Not the red of a formation in contact, which
 * stays inside it, nor the gold of the player's selection for orders.
 */
export const PICKED_EDGE = '#6fe3ff';

/** Who looks at the map, for whose order lines are drawn (PLAN 7.4b). */
export interface OrderViewer {
  /** The formation whose panel is open, or 0. */
  picked: number;
  /** The player's selection for orders. */
  selected: ReadonlySet<number>;
  /** The player's nation, or 0. */
  player: number;
  /** The nation whose panel is open, or 0. */
  nation: number;
}

/**
 * Whether formation `id` of `nation` has its order line drawn (PLAN 7.4b, ADR-441): the one whose
 * panel is open, the player's selection, the player's own and those of the nation whose panel is
 * open. Every other's goes: in a war at T1 they were a web of dashed lines from formations off
 * the screen (the critic of 2026-10-07; N4, N5), where AoC draws none.
 */
export function orderShown(id: number, nation: number, v: OrderViewer): boolean {
  return id === v.picked || v.selected.has(id) || (nation !== 0 && (nation === v.player || nation === v.nation));
}

/**
 * The T1 ↔ T2 change in two parts (PLAN 2.7c): for FADE_MS the box fades and shrinks by
 * MARKER_SHRINK into the group while the sprites fade in; the strength bar and the number stay
 * for that time and go over BAR_LINGER_MS after it. Out of T2 the same, backwards.
 */
export const BAR_LINGER_MS = 220;
export const MORPH_MS = FADE_MS + BAR_LINGER_MS;
/**
 * 0.13 and no more: at a corner of the box the motion of its two edges adds up (13 + 8.5 px from
 * the centre), and a white flag chip against the dark outline is nearly full contrast. At 0.2
 * that corner pixel changed by 67 of 255 in one frame; the limit for a change without popping
 * is 48 (ADR-71, ADR-72).
 */
export const MARKER_SHRINK = 0.13;

/**
 * The sprites' share and the markers' morph at progress `p` of the T1 ↔ T2 change (0 = T1,
 * 1 = T2, linear in time: `TierHandover.linear`). The shrink is linear in time: an edge at a
 * steady speed changes a pixel less than one that eases to one and a half times that speed.
 */
export function markerMorph(p: number): { elements: number; morph: MarkerMorph } {
  const first = FADE_MS / MORPH_MS;
  const q = Math.max(0, Math.min(1, p / first));
  const late = Math.max(0, Math.min(1, (p - first) / (1 - first)));
  return { elements: smooth(q), morph: { box: 1 - smooth(q), scale: 1 - MARKER_SHRINK * q, bar: 1 - smooth(late) } };
}

/**
 * Where a hero's marker of size `ms` about (px, py) stands so that it covers none of the markers `placed` this frame
 * (ROADMAP R34g): where it is if it covers none; else just above those it covers, or just below them (and on from
 * there while it covers one, HERO_CLEAR_STEPS times at most), whichever covers less of the others (above when even);
 * never further from its place than HERO_REACH of its heights (ROADMAP R291): with no clear place that near on its
 * side it takes one on the other, and with none on either the place that covers the least.
 */
export function heroClear(
  placed: readonly { x: number; y: number; w: number; h: number; alpha: number }[],
  px: number,
  py: number,
  ms: number,
  /** The side it stood on in the last frame (ROADMAP R131): -1 above, 1 below, 0 on its place. It keeps it while it must stand off. */
  side = 0,
  /** How wide it is drawn, before `ms`: its box, or its vehicle's picture where that is wider (ROADMAP R288c, the ball look). */
  wide = BOX_W,
  /** And how far over its box's top the picture's crew stands, before `ms`. */
  above = 0,
): number {
  const rectAt = (cy: number): [number, number, number, number] => heroRect(px, cy, ms, wide, above);
  const cover = (cy: number): number => heroCover(placed, px, cy, ms, wide, above);
  if (cover(py) <= 0) return py;
  // Just over those it covers, or just under them; and from there over or under those it covers there, a few times
  // (ROADMAP R288c: a vehicle twice its box's width among a port's fleets was clear of the first and on the next), while
  // that is within HERO_REACH of its place (ROADMAP R291): the places on side `dir`, the nearest first.
  const reach = HERO_REACH * MARKER_H * ms;
  const places = (dir: number): number[] => {
    const out: number[] = [];
    let cy = py;
    for (let n = 0; n < HERO_CLEAR_STEPS && cover(cy) > 0; n++) {
      const [x, y, w, h] = rectAt(cy);
      const under = placed.filter((o) => o.alpha > 0.01 && o.x < x + w && x < o.x + o.w && o.y < y + h && y < o.y + o.h);
      // Above them clear of a stack's tag too, which stands 6 px over its box.
      cy = dir < 0 ? Math.min(...under.map((o) => o.y)) - 8 - (MARKER_H - BOX_H / 2) * ms : Math.max(...under.map((o) => o.y + o.h)) + 2 + (BOX_H / 2 + above) * ms;
      if (Math.abs(cy - py) > reach) break;
      out.push(cy);
    }
    return out;
  };
  const [down, up] = [places(1), places(-1)];
  // Its side as ever: the one it had, or the one whose first step covers less (above when even, or with no step below).
  const first = side !== 0 ? side : down.length > 0 && (up.length === 0 || cover(down[0]!) < cover(up[0]!)) ? 1 : -1;
  // The first clear place on its side, else on the other; with none clear in reach, the place that covers the least:
  // of those on its side, then the other's, then its own.
  let [best, least] = [py, Infinity];
  for (const cy of [...(first > 0 ? down : up), ...(first > 0 ? up : down), py]) {
    const c = cover(cy);
    if (c <= 0) return cy;
    if (c < least) [best, least] = [cy, c];
  }
  return best;
}

/** The box of a hero's marker of size `ms` about (cx, cy), `wide` and with `above` over its top (both before `ms`): x, y, w, h. */
function heroRect(cx: number, cy: number, ms: number, wide: number, above: number): [number, number, number, number] {
  return [cx - (wide / 2) * ms, cy - (BOX_H / 2 + above) * ms, wide * ms, (MARKER_H + above) * ms];
}

/** How much of the markers `placed` a hero's marker about (cx, cy) lies over, px² (`heroClear`'s measure). */
export function heroCover(placed: readonly { x: number; y: number; w: number; h: number; alpha: number }[], cx: number, cy: number, ms: number, wide = BOX_W, above = 0): number {
  const [x, y, w, h] = heroRect(cx, cy, ms, wide, above);
  let sum = 0;
  for (const o of placed) if (o.alpha > 0.01) sum += Math.max(0, Math.min(x + w, o.x + o.w) - Math.max(x, o.x)) * Math.max(0, Math.min(y + h, o.y + o.h) - Math.max(y, o.y));
  return sum;
}

/**
 * Where a hero's marker stands beside its place, at its own height, so that it covers none of `placed` (ROADMAP R291):
 * for one with no clear place over or under it within HERO_REACH (`heroClear`: a column of divisions by Berlin, and the
 * Maus's marker hid one of them whole). Just left of those it covers or just right of them, and on from there, within
 * HERO_REACH: the side it had (`side`: -1 left, 1 right) where that has a clear place, else the nearer; null with none.
 */
export function heroBeside(
  placed: readonly { x: number; y: number; w: number; h: number; alpha: number }[],
  px: number,
  py: number,
  ms: number,
  side = 0,
  wide = BOX_W,
  above = 0,
  /** The view's width: with its place in the view it does not stand beside it outside the view. */
  vw = Infinity,
): number | null {
  const reach = HERO_REACH * MARKER_H * ms;
  const half = (wide / 2) * ms;
  const inView = (cx: number): boolean => px < 0 || px > vw || (cx - half >= 0 && cx + half <= vw);
  const clearOn = (dir: number): number | null => {
    let cx = px;
    for (let n = 0; n < HERO_CLEAR_STEPS && heroCover(placed, cx, py, ms, wide, above) > 0; n++) {
      const [x, y, w, h] = heroRect(cx, py, ms, wide, above);
      const under = placed.filter((o) => o.alpha > 0.01 && o.x < x + w && x < o.x + o.w && o.y < y + h && y < o.y + o.h);
      // Clear of a stack's tag and a retreat's badge too, which reach 4 px past their box's sides.
      cx = dir < 0 ? Math.min(...under.map((o) => o.x)) - BESIDE_GAP - half : Math.max(...under.map((o) => o.x + o.w)) + BESIDE_GAP + half;
      if (Math.abs(cx - px) > reach) return null;
    }
    return heroCover(placed, cx, py, ms, wide, above) > 0 || !inView(cx) ? null : cx;
  };
  const [left, right] = [clearOn(-1), clearOn(1)];
  if (side < 0 && left !== null) return left;
  if (side > 0 && right !== null) return right;
  if (left === null || right === null) return left ?? right;
  return px - left <= right - px ? left : right;
}

/** The gap `heroBeside` leaves to the box it steps past, px. */
const BESIDE_GAP = 6;
/** How many times `heroClear` steps on from a place that still covers a marker. */
const HERO_CLEAR_STEPS = 4;
/**
 * How far from its place a hero's marker may stand, in its own heights (`MARKER_H` at its size; ROADMAP R291, ADR-1218):
 * 136 px at the heroes' twice (past two markers one over the other: 103 under them, 129 over them). Stepping on with
 * no bound (R288c), the Maus by Berlin stood 341 px from its place in the ball look at 1,500 m/px: south of Prague.
 */
export const HERO_REACH = 2;

/** A hero's marker moves to where it stands clear at this speed at most, px a ms (ROADMAP R131): 6 px a frame. */
export const HERO_LIFT_PX_MS = 0.3;
/** The longest frame the move is reckoned by, ms: a slow frame is no leap. */
const HERO_LIFT_FRAME_MS = 20;

/**
 * How far each hero's marker stands from its formation, from frame to frame (ROADMAP R131). `heroClear` chose its
 * place anew in each frame against that frame's markers: as the zoom changed it leapt 30 px at a step, and for a
 * frame to the other side of its unit while the boxes about it eased (R125's wheel run, seed 56951, day 30). Now it
 * keeps its side while it stands off, and goes to its place at HERO_LIFT_PX_MS. One new to the view, or not drawn
 * for half a second, stands there at once.
 */
export class HeroLifts {
  private was = new Map<number, { lift: number; at: number }>();
  private now = new Map<number, { lift: number; at: number }>();
  private moving = false;

  begin(): void {
    this.now = new Map();
    this.moving = false;
  }

  /** The side `key`'s marker stood on in the last frame: -1 above its formation, 1 below, 0 on it or new. */
  side(key: number): number {
    return Math.sign(this.was.get(key)?.lift ?? 0);
  }

  /** The lift drawn at `now` for a marker that should stand `want` px from its formation. */
  lift(key: number, want: number, now: number): number {
    const was = this.was.get(key);
    let lift = want;
    if (was && now >= was.at && now - was.at < 500) {
      const most = HERO_LIFT_PX_MS * Math.min(HERO_LIFT_FRAME_MS, now - was.at);
      lift = was.lift + Math.max(-most, Math.min(most, want - was.lift));
      if (Math.abs(lift - want) > 0.01) this.moving = true;
    }
    this.now.set(key, { lift, at: now });
    return lift;
  }

  end(): void {
    this.was = this.now;
  }

  /**
   * How far formation `id`'s marker stood from it in the last frame, px (ROADMAP R290: its march's arrow starts there):
   * of the copies of a looping map the one that stood off the most (a copy outside the view covers none).
   */
  of(id: number): number {
    let lift = 0;
    for (let copy = 0; copy < 4; copy++) {
      const was = this.was.get(id * 4 + copy);
      if (was && Math.abs(was.lift) > Math.abs(lift)) lift = was.lift;
    }
    return lift;
  }

  /** The key of how far beside its place the marker of key `key` stands (ROADMAP R291): its own, eased as the other. */
  static across(key: number): number {
    return -(key + 1);
  }

  /** As `of`, how far beside its formation (under 0: left of it). */
  besideOf(id: number): number {
    let lift = 0;
    for (let copy = 0; copy < 4; copy++) {
      const was = this.was.get(HeroLifts.across(id * 4 + copy));
      if (was && Math.abs(was.lift) > Math.abs(lift)) lift = was.lift;
    }
    return lift;
  }

  /** True while a hero's marker is on its way (the view keeps redrawing). */
  animating(): boolean {
    return this.moving;
  }

  clear(): void {
    this.was.clear();
    this.now.clear();
    this.moving = false;
  }
}

export interface PlacedMarker {
  id: number;
  nation: number;
  /** Drawn with a retreat's badge (PLAN 7.4g2): it, or a formation of its stack, is on the retreat. */
  retreating: boolean;
  /** World position in cells. */
  wx: number;
  wy: number;
  /** Opacity of the box; `bar` that of the strength bar and the number; `scale` of the box (PLAN 2.7c). */
  alpha: number;
  bar: number;
  /** The marker's own part of both, without the layer's: 1 shown, less on its way into a stack or out of one. */
  own: number;
  scale: number;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  /** The formations it stands for, itself first: more than one for a stack (PLAN 2.7s1). */
  members: number[];
  /** What its strength bar shows (ROADMAP R95): its formation's men of its full strength, 0 to 1 (a hero's health). */
  share: number;
  /** Whether it has the frame of the formation whose panel is open: it is that formation, or its stack holds it (PLAN 2.14f3). */
  picked: boolean;
  /** A stack's tag, on the box's corner and reaching out of it (CSS px): what a city name keeps clear of besides the box (PLAN 2.7u). */
  tag?: { x: number; y: number; w: number; h: number };
  /** Where its order's line starts, CSS px, when one is drawn: its formation's place, or a hero's marker where that stands clear of it (ROADMAP R290). */
  orderFrom?: [number, number];
  /** A hero's: how much of the other markers it is drawn over, px², by its picture's width where that is wider than its box (ROADMAP R291). */
  covers?: number;
}

/**
 * m/px where T1 markers are the unit layer: from T1_MIN_M down the T2 element sprites take over,
 * above T1_MAX_M the T0 counters (`handover.ts`: both are states, and a change takes time).
 */
export const T1_MIN_M = 300;
export const T1_MAX_M = 2000;
const BOX_W = 26;
const BOX_H = 17;
/**
 * Under the box (ROADMAP R95, ADR-1087, the user's decision of 2026-11-16: no pips, a thin strength bar, a larger
 * number on a wider plate): the bar's row, the number's row, the number's type, and the plate's width (wider than the
 * box by 4 px a side: "12.5k" in Lato's Bold of 11 px is 27.7 px wide, "405.0k" 34.1). Until R95 a pip for each
 * element stood there (PLAN 7.21c2, ADR-498), in a panel of 13 px over a number of 9 px.
 */
const BAR_ROW_H = 4;
const NUMBER_H = 13;
const NUMBER_PX = 11;
const PLATE_W = 34;
/**
 * A marker's footprint in CSS px at unit size 1: the plate's width, and the box with the strength
 * bar and the number under it: 34 by 34 (26 by 41 with the pips, PLAN 7.21c2 to ROADMAP R95).
 */
export const MARKER_W = PLATE_W;
export const MARKER_H = BOX_H + BAR_ROW_H + NUMBER_H;
const CHIP_W = 9;
const CHIP_H = 6;

/**
 * Strength as shown: under 1,000 exact, then thousands with one decimal ("12.3k"), and from a
 * million on (the folded counters of PLAN 1.45b) millions with two ("1.48M").
 */
export function strengthText(men: number): string {
  const m = Math.round(men);
  if (m < 1000) return String(m);
  return m < 999_950 ? `${(m / 1000).toFixed(1)}k` : `${(m / 1e6).toFixed(2)}M`;
}

function symbolPath(ctx: CanvasRenderingContext2D, s: UnitSymbol, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  switch (s) {
    case 'infantry': // NATO cross
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h);
      ctx.moveTo(x + w, y);
      ctx.lineTo(x, y + h);
      break;
    case 'armour': // track oval
      ctx.ellipse(x + w / 2, y + h / 2, w * 0.36, h * 0.3, 0, 0, Math.PI * 2);
      break;
    case 'motorised': // cross + wheel line
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h);
      ctx.moveTo(x + w, y);
      ctx.lineTo(x, y + h);
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w / 2, y + h);
      break;
    case 'cavalry': // single slash
      ctx.moveTo(x, y + h);
      ctx.lineTo(x + w, y);
      break;
    case 'mountain': // peak
      ctx.moveTo(x + w * 0.25, y + h);
      ctx.lineTo(x + w / 2, y + h * 0.35);
      ctx.lineTo(x + w * 0.75, y + h);
      break;
    case 'garrison': // bar
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
      break;
    case 'fleet': // a hull and its mast
      ctx.moveTo(x, y + h * 0.5);
      ctx.lineTo(x + w, y + h * 0.5);
      ctx.lineTo(x + w * 0.78, y + h);
      ctx.lineTo(x + w * 0.22, y + h);
      ctx.closePath();
      ctx.moveTo(x + w / 2, y + h * 0.5);
      ctx.lineTo(x + w / 2, y);
      break;
  }
  ctx.stroke();
}

/** The box of a marker with its top-left corner at (x, y): backing, the nation's fill, outline, symbol, flag chip. */
/** A marker's prop in the ball look (PLAN 7.174f): its symbol's men, tanks, lorries or ships. */
export function markerProp(symbol: UnitSymbol): Prop2d {
  return symbol === 'armour' ? 'treads' : symbol === 'motorised' ? 'wheels' : symbol === 'fleet' ? 'hull' : 'helmet';
}

/** A hero's marker in the ball look (ROADMAP R288c): px a unit of its picture (its ball some 0.8 of a marker's, HERO_SCALE × that on the screen), and the most the picture is wide (a ship's). */
const HERO_MARKER_PX = 0.38;
const HERO_MARKER_W = 52;
/** Px a unit of hero `kind`'s picture on its marker in the ball look, and how wide the picture is with it. */
function heroMarkerPx(kind: number): number {
  const [x0, , x1] = heroSideBounds(kind);
  return Math.min(HERO_MARKER_PX, HERO_MARKER_W / (x1 - x0));
}
function heroMarkerWidth(kind: number): number {
  const [x0, , x1] = heroSideBounds(kind);
  return (x1 - x0) * heroMarkerPx(kind);
}
/** How far over the box's top the picture and its crew's ball reach. */
function heroMarkerAbove(kind: number): number {
  const [, y0, , y1] = heroSideBounds(kind);
  const px = heroMarkerPx(kind);
  const half = ((y1 - y0) * px) / 2;
  return Math.max(0, half - BOX_H / 2, half - (sideAnchor(kind)[1] - y0) * px + SIDE_BALL_R * px - BOX_H / 2);
}

/** The radius of a marker's ball, CSS px (before the unit size): the box's height and a little. */
export const MARKER_BALL_R = BOX_H / 2 + 1;

function boxArt(ctx: CanvasRenderingContext2D, m: MarkerInput, x: number, y: number, colorOf: (nation: number) => string, flagOf: (nation: number) => CanvasImageSource | null, balls = false): void {
  if (balls) {
    // A countryball in the box's place (PLAN 7.174f), looking the way of its order.
    const look = m.target && m.target[0] < m.x ? -1 : 1;
    if (m.heroKind !== undefined && m.heroKind >= 0 && typeof document !== 'undefined') {
      // A hero (ROADMAP R288c): its vehicle from the side about the box's middle, the nation's ball its crew as at T2
      // (R288a): the ball at the picture's anchor, what is under its eyes drawn over it.
      const kind = m.heroKind;
      const [x0, y0, x1, y1] = heroSideBounds(kind);
      const px = heroMarkerPx(kind);
      const [w, h] = [(x1 - x0) * px, (y1 - y0) * px];
      const [left, top] = [x + BOX_W / 2 - w / 2, y + BOX_H / 2 - h / 2];
      const [ax, ay] = sideAnchor(kind);
      const bx = look > 0 ? left + (ax - x0) * px : left + (x1 - ax) * px;
      const by = top + (ay - y0) * px;
      const r = SIDE_BALL_R * px;
      paintHeroIcon(ctx, kind, left, top, w, h, look > 0);
      drawBall2d(ctx, bx, by, r, { flag: flagOf(m.nation), tint: colorOf(m.nation), look, prop: 'none', engaged: m.engaged });
      ctx.save();
      ctx.beginPath();
      ctx.rect(left - 1, by + SIDE_CUT * r, w + 2, top + h + 1 - (by + SIDE_CUT * r));
      ctx.clip();
      paintHeroIcon(ctx, kind, left, top, w, h, look > 0);
      ctx.restore();
      return;
    }
    drawBall2d(ctx, x + BOX_W / 2, y + BOX_H / 2, MARKER_BALL_R, { flag: flagOf(m.nation), tint: colorOf(m.nation), look, prop: markerProp(m.symbol), engaged: m.engaged });
    return;
  }
  ctx.fillStyle = 'rgba(16, 18, 24, 0.82)';
  ctx.fillRect(x - 1, y - 1, BOX_W + 2, BOX_H + 1);
  ctx.fillStyle = colorOf(m.nation);
  ctx.fillRect(x, y, BOX_W, BOX_H);
  ctx.strokeStyle = m.engaged ? '#ff4d3d' : 'rgba(0, 0, 0, 0.85)';
  ctx.lineWidth = m.engaged ? 2 : 1;
  ctx.strokeRect(x + 0.5, y + 0.5, BOX_W - 1, BOX_H - 1);
  ctx.strokeStyle = 'rgba(10, 10, 14, 0.9)';
  ctx.lineWidth = 1.3;
  if (m.heroKind !== undefined && m.heroKind >= 0 && typeof document !== 'undefined') {
    // A hero (ROADMAP R288c): its vehicle from the side for its arm's symbol, a pale edge about it on a dark nation's colour.
    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowBlur = 2;
    paintHeroIcon(ctx, m.heroKind, x + 2, y + 2, BOX_W - 4, BOX_H - 4);
    ctx.restore();
  } else symbolPath(ctx, m.symbol, x + 4, y + 3, BOX_W - 8, BOX_H - 6);
  const flag = flagOf(m.nation);
  if (flag) {
    // The chip in device px, drawn one to one on a whole device pixel: the same pixels on every
    // renderer (ROADMAP R79b). Sampled to its size at draw time, nearest, the flag's 36 × 24 into
    // 9 × 6 put each sample on the edge of two of its pixels, which the GPU and the CPU take on
    // different sides: the overlay (on the GPU) and the box's picture (`boxSprite`, on the CPU)
    // had two flags, a jump of 148 of 255 at the morph's first frame.
    const t = ctx.getTransform();
    const chip = chipOf(flag, Math.max(1, Math.round(CHIP_W * t.a)), Math.max(1, Math.round(CHIP_H * t.d)));
    const [dx, dy] = [Math.round(t.a * (x + 1) + t.e), Math.round(t.d * (y + 1) + t.f)];
    ctx.drawImage(chip, (dx - t.e) / t.a, (dy - t.f) / t.d, chip.width / t.a, chip.height / t.d);
  }
}

/** Flag chips made, by flag and size in device px. */
const chips = new WeakMap<object, Map<number, HTMLCanvasElement>>();

/**
 * `flag` as a chip of `w` × `h` device px, each pixel the mean of the flag's pixels it covers (a
 * box filter, in JavaScript: no renderer's sampling in it).
 */
function chipOf(flag: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  let made = chips.get(flag);
  if (!made) chips.set(flag, (made = new Map()));
  const key = w * 4096 + h;
  const have = made.get(key);
  if (have) return have;
  const src = flag as { width: number | SVGAnimatedLength; height: number | SVGAnimatedLength };
  const [sw, sh] = [typeof src.width === 'number' ? src.width : src.width.baseVal.value, typeof src.height === 'number' ? src.height : src.height.baseVal.value];
  const read = document.createElement('canvas');
  [read.width, read.height] = [Math.max(1, Math.round(sw)), Math.max(1, Math.round(sh))];
  const rg = read.getContext('2d', { willReadFrequently: true })!;
  rg.drawImage(flag, 0, 0);
  const s = rg.getImageData(0, 0, read.width, read.height).data;
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  const g = c.getContext('2d')!;
  const out = g.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      // The flag's pixels whose centres fall in this one's square.
      const [x0, x1] = [Math.floor((i * read.width) / w), Math.max(Math.floor((i * read.width) / w) + 1, Math.floor(((i + 1) * read.width) / w))];
      const [y0, y1] = [Math.floor((j * read.height) / h), Math.max(Math.floor((j * read.height) / h) + 1, Math.floor(((j + 1) * read.height) / h))];
      const sum = [0, 0, 0, 0];
      for (let y = y0; y < Math.min(y1, read.height); y++)
        for (let x = x0; x < Math.min(x1, read.width); x++) for (let ch = 0; ch < 4; ch++) sum[ch]! += s[(y * read.width + x) * 4 + ch]!;
      const n = (Math.min(y1, read.height) - y0) * (Math.min(x1, read.width) - x0);
      for (let ch = 0; ch < 4; ch++) out.data[(j * w + i) * 4 + ch] = Math.round(sum[ch]! / n);
    }
  g.putImageData(out, 0, 0);
  made.set(key, c);
  return c;
}

/** Room around the box in its picture, CSS px (the engaged outline reaches half a pixel out). */
const SPRITE_PAD = 2;
/** And in the ball look, where the ball and its prop reach past the box (PLAN 7.174f). */
const spritePad = (balls: boolean): number => (balls ? SPRITE_PAD + 2 * MARKER_BALL_R : SPRITE_PAD);

/**
 * A picture of a marker's box at `scale` device px per CSS px, as it is drawn at rest, its corner
 * (`fx`, `fy`) device px into the picture: where the box at rest stands between two device
 * pixels, its picture does too (PLAN 7.1l8; at a ratio of 1.5 a box's corner is on a half pixel).
 */
function boxSprite(m: MarkerInput, colorOf: (nation: number) => string, flagOf: (nation: number) => CanvasImageSource | null, scale: number, fx: number, fy: number, balls = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  // A ball and its prop reach past the box: room for them in the ball look.
  const pad = spritePad(balls);
  c.width = Math.ceil((BOX_W + 2 * pad) * scale + fx);
  c.height = Math.ceil((BOX_H + 2 * pad) * scale + fy);
  const g = c.getContext('2d')!;
  g.setTransform(scale, 0, 0, scale, fx, fy);
  g.imageSmoothingEnabled = false;
  boxArt(g, m, pad, pad, colorOf, flagOf, balls);
  return c;
}

/** A device pixel's share a picture's corner is placed by: 8 places between two pixels. */
const PHASE_STEPS = 8;

/** A formation's order to draw (`drawOrderArrows`): where it is, its target and a fleet's or a march's way. */
export interface OrderArrow {
  /** Its place in the rules, in cells: the way's first point is there. */
  x: number;
  y: number;
  target: [number, number] | null;
  way?: ArrayLike<number> | null;
  /** Where the line starts, if not at (x, y): where the formation is drawn (the close tiers, between ticks). */
  from?: [number, number];
}

/**
 * The way of an order in cells, `x, y` by twos: from where the formation is drawn, then its way's
 * turns (each on the near side of the one before: `wayLine`), or straight to its target (the copy
 * of it nearest the formation on a world that wraps). Null with no target.
 */
export function orderLine(m: OrderArrow, geo: MapGeometry): number[] | null {
  if (!m.target) return null;
  const line: number[] = m.from ? [m.from[0], m.from[1]] : [m.x, m.y];
  const way = m.way;
  if (way && way.length >= 4) {
    const dx = m.x - way[0]!;
    for (let i = 2; i < way.length; i += 2) line.push(way[i]! + dx, way[i + 1]!);
  } else {
    let tx = m.target[0];
    if (geo.wrapX && Math.abs(tx - m.x) > geo.w / 2) tx += tx < m.x ? geo.w : -geo.w;
    line.push(tx, m.target[1]);
  }
  return line;
}

/**
 * Order arrows (PLAN 2.1; 4.7d, 7.4g3: along the way): a dashed line from each formation along
 * its way's turns, or straight to its target, with an arrow head; at the canvas's alpha. The
 * fleets' and the picked or selected formations' since ROADMAP R89a (a land formation's march is
 * a movement arrow, `moveArrows`): the
 * markers draw them at T1, the view at T2 and T3 (the user's request of 2026-10-29).
 */
export function drawOrderArrows(
  ctx: CanvasRenderingContext2D,
  orders: readonly OrderArrow[],
  cam: Camera,
  geo: MapGeometry,
  vw: number,
  vh: number,
  /** A dark edge under the line and its head, wider: at every tier since ROADMAP R89c (once for the light ground of the close tiers alone). */
  edge = false,
): void {
  const offs = itemOffsets(cam, geo, vw);
  for (const m of orders) {
    const line = orderLine(m, geo);
    if (!line) continue;
    for (const off of offs) {
      const pts: [number, number][] = [];
      for (let i = 0; i < line.length; i += 2) pts.push(worldToScreen(cam, line[i]! + off, line[i + 1]!, vw, vh));
      strokeOrderLine(ctx, pts, vw, vh, edge);
    }
  }
}

/** An order's line along `pts` on the screen, dashed, with its head at the last: not drawn when none of it is in the view. */
function strokeOrderLine(ctx: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], vw: number, vh: number, edge: boolean): void {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const p of pts) [x0, x1, y0, y1] = [Math.min(x0, p[0]), Math.max(x1, p[0]), Math.min(y0, p[1]), Math.max(y1, p[1])];
  if (pts.length < 2 || x1 < 0 || x0 > vw || y1 < 0 || y0 > vh) return;
  const [ax, ay] = pts[pts.length - 2]!;
  const [bx, by] = pts[pts.length - 1]!;
  const ang = Math.atan2(by - ay, bx - ax);
  ctx.save();
  ctx.setLineDash([]);
  if (edge) {
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.moveTo(pts[0]![0], pts[0]![1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]![0], pts[i]![1]);
    ctx.moveTo(bx - 9 * Math.cos(ang - 0.45), by - 9 * Math.sin(ang - 0.45));
    ctx.lineTo(bx, by);
    ctx.lineTo(bx - 9 * Math.cos(ang + 0.45), by - 9 * Math.sin(ang + 0.45));
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  ctx.lineWidth = edge ? 2 : 1.5;
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = 'rgba(255, 232, 150, 0.9)';
  ctx.beginPath();
  ctx.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]![0], pts[i]![1]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(bx, by);
  const head = edge ? 9 : 7;
  ctx.lineTo(bx - head * Math.cos(ang - 0.45), by - head * Math.sin(ang - 0.45));
  ctx.moveTo(bx, by);
  ctx.lineTo(bx - head * Math.cos(ang + 0.45), by - head * Math.sin(ang + 0.45));
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the markers (already in the CSS-px transform of `ctx`) and returns where they went.
 * `colorOf` gives a nation's CSS colour; `flagOf` its flag image (or null).
 */
export function drawMarkers(
  ctx: CanvasRenderingContext2D,
  markers: readonly MarkerInput[],
  majors: ArrayLike<number>,
  cam: Camera,
  geo: MapGeometry,
  vw: number,
  vh: number,
  alpha: number,
  colorOf: (nation: number) => string,
  flagOf: (nation: number) => CanvasImageSource | null,
  /** Unit-size setting (PLAN 1.39a): scales each marker about its position. */
  size = 1,
  morph: MarkerMorph = AT_REST,
  /** The stacks of the frame (PLAN 2.7s1): by formation id, its opacity, the number it shows and what it stands for. None: every marker alone. */
  stacks?: ReadonlyMap<number, StackedMarker>,
  /** The formation whose panel is open, or 0 (PLAN 2.14f3): its marker, or the stack it is in, has a frame. */
  picked = 0,
  /** The ball look (PLAN 7.174f): each box a countryball. */
  balls = false,
  /** The heroes' markers from frame to frame, and the frame's time (ROADMAP R131). None: each where `heroClear` puts it. */
  lifts?: HeroLifts,
  now = 0,
): PlacedMarker[] {
  lifts?.begin();
  const placed: PlacedMarker[] = [];
  const boxAlpha = alpha * morph.box;
  const barAlpha = alpha * morph.bar;
  if (Math.max(boxAlpha, barAlpha) <= 0.01) {
    lifts?.end();
    return placed;
  }
  ctx.save();
  ctx.globalAlpha = boxAlpha;
  ctx.imageSmoothingEnabled = false;
  const offs = itemOffsets(cam, geo, vw);
  // The order lines of the fleets and of what is picked below the boxes (the marches' arrows are the view's, under these).
  // With the dark edge at T1 too (ROADMAP R89c): the movement arrows' rim.
  // A hero's is drawn at its turn below, from where its marker stands (ROADMAP R290).
  if (boxAlpha > 0.01) drawOrderArrows(ctx, markers.filter((m) => m.wayShown && !m.hero), cam, geo, vw, vh, true);
  // Pictures of the boxes, made when a morph needs them (one for each nation, symbol and state).
  const sprites = new Map<string, HTMLCanvasElement>();
  // Boxes, back to front by y; a hero's above the others (PLAN 7.184b3), its pips and number not under theirs.
  const order = [...markers].sort((a, b) => Number(a.hero ?? false) - Number(b.hero ?? false) || a.y - b.y || a.id - b.id);
  ctx.font = `700 9px ${UNIT_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // Each with the size its marker is drawn at (a hero's is larger: PLAN 7.184b3).
  const tags: { px: number; py: number; x: number; y: number; text: string; alpha: number; of: number; s: number }[] = [];
  /**
   * The boxes that stand for a formation on the retreat (PLAN 7.4g2): a badge on the corner, drawn
   * with the tags. Of a stack, when any of its formations is (a retreat begins where its stack
   * stands); a click through the stack shows which.
   */
  const retreats: { px: number; py: number; x: number; y: number; alpha: number; s: number }[] = [];
  const retreating = new Set<number>();
  for (const m of markers) if (m.retreating) retreating.add(m.id);
  const frames: { px: number; py: number; x: number; y: number; alpha: number; s: number }[] = [];
  for (const m of order) {
    // A hero's marker is HERO_SCALE × the others' (PLAN 7.184b3).
    const ms = m.hero ? size * HERO_SCALE : size;
    for (let copy = 0; copy < offs.length; copy++) {
      const off = offs[copy]!;
      const stack = stacks?.get(m.id);
      // The box stands on its formation, or a few px from it to keep clear of a marker of
      // another nation (PLAN 2.7s2); the order arrow starts at the formation (a hero's at its marker: below).
      const [fx, fy] = worldToScreen(cam, m.x + off, m.y, vw, vh);
      let px = fx + (stack?.dx ?? 0);
      let py = fy + (stack?.dy ?? 0);
      let heroLine: [number, number] | null = null;
      let heroOver = -1;
      // A hero's marker over others (ROADMAP R34g; critic run 30, R30-N4: Bismarck's hid the German fleets'
      // "×3" at Kiel, and every click opened Bismarck): stepped clear of them, a line to its place.
      if (m.hero) {
        const key = m.id * 4 + copy;
        // In the ball look its vehicle is wider than its box (ROADMAP R288c): clear of the others by the picture's width.
        const pictured = balls && m.heroKind !== undefined && m.heroKind >= 0 && typeof document !== 'undefined';
        const wide = pictured ? Math.max(BOX_W, heroMarkerWidth(m.heroKind!)) : BOX_W;
        const over = pictured ? heroMarkerAbove(m.heroKind!) : 0;
        const clear = heroClear(placed, px, py, ms, lifts?.side(key) ?? 0, wide, over);
        let [wantX, wantY] = [0, clear - py];
        // With no clear place over or under it within reach, beside its place where one is (ROADMAP R291).
        if (heroCover(placed, px, clear, ms, wide, over) > 0) {
          const beside = heroBeside(placed, px, py, ms, lifts?.side(HeroLifts.across(key)) ?? 0, wide, over, vw);
          if (beside !== null) [wantX, wantY] = [beside - px, 0];
        }
        px += lifts ? lifts.lift(HeroLifts.across(key), wantX, now) : wantX;
        py += lifts ? lifts.lift(key, wantY, now) : wantY;
        heroOver = heroCover(placed, px, py, ms, wide, over);
        if (py !== fy || px !== fx) {
          ctx.save();
          ctx.globalAlpha = boxAlpha;
          ctx.strokeStyle = colorOf(m.nation);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          // From its place to the nearest point of its box and plate.
          ctx.moveTo(fx, fy);
          ctx.lineTo(Math.min(Math.max(fx, px - (BOX_W / 2) * ms), px + (BOX_W / 2) * ms), Math.min(Math.max(fy, py - (BOX_H / 2) * ms), py + (MARKER_H - BOX_H / 2) * ms));
          ctx.stroke();
          ctx.restore();
        }
        // Its order's line from where its marker stands (ROADMAP R290; the user: "the arrow is in the wrong place"):
        // from its formation's place, under the markers it stepped clear of, the line began at another division's box.
        // Over the others' boxes, which were placed before it, and under its own.
        const line = m.wayShown && boxAlpha > 0.01 ? orderLine(m, geo) : null;
        if (line) {
          const pts: [number, number][] = [[px, py]];
          for (let i = 2; i < line.length; i += 2) pts.push(worldToScreen(cam, line[i]! + off, line[i + 1]!, vw, vh));
          ctx.save();
          ctx.globalAlpha = boxAlpha;
          strokeOrderLine(ctx, pts, vw, vh, true);
          ctx.restore();
          heroLine = [px, py];
        }
      }
      const x = Math.round(px - BOX_W / 2);
      const y = Math.round(py - BOX_H / 2);
      if (px + BOX_W * ms < 0 || py + BOX_H * ms < 0 || px - BOX_W * ms > vw || py - BOX_H * ms > vh) continue;
      // In a stack: its men are in its lead's number. On its way in or out: fading where it stands.
      const part = stack?.alpha ?? 1;
      if (part <= 0.01) continue;
      const members = stack?.members ?? [m.id];
      ctx.save();
      if (ms !== 1) {
        ctx.translate(px, py);
        ctx.scale(ms, ms);
        ctx.translate(-px, -py);
      }
      // The strength bar and the number under the box, on their dark plate. They have an opacity of
      // their own: on the way to T2 they stay while the box goes (PLAN 2.7c). A stack's number is
      // its men together, its bar its lead's; its tag says how many it stands for.
      const text = m.health !== undefined ? `${Math.round(m.health * 100)}%` : strengthText(stack?.strength ?? m.strength);
      // Not those of a formation in contact (PLAN 2.14f4, ADR-92): its elements come in at the
      // block deployed against the enemy, up to 43 px from here at the boundary, and the bar
      // would linger beside the group and not on it. They go with the box.
      const bar = (m.engaged ? boxAlpha : barAlpha) * part;
      // What the bar shows: its men of its full strength (a hero's health).
      const share = m.health ?? (m.full > 0 ? Math.max(0, Math.min(1, m.strength / m.full)) : 1);
      if (bar > 0.01) {
        ctx.globalAlpha = bar;
        ctx.fillStyle = 'rgba(16, 18, 24, 0.82)';
        const plateX = x - (PLATE_W - BOX_W) / 2;
        ctx.fillRect(plateX, y + BOX_H, PLATE_W, BAR_ROW_H + NUMBER_H);
        // How many formations it stands for: a tag, drawn after all the boxes (below).
        if (members.length > 1) tags.push({ px, py, x, y, text: `×${members.length}`, alpha: bar, of: placed.length, s: ms });
        // The strength bar, the plate's width.
        const f = share;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fillRect(plateX + 1, y + BOX_H + 1, PLATE_W - 2, 2);
        ctx.fillStyle = f > 0.5 ? '#8bd17c' : f > 0.25 ? '#f1c40f' : '#e74c3c';
        ctx.fillRect(plateX + 1, y + BOX_H + 1, Math.round((PLATE_W - 2) * f), 2);
        ctx.fillStyle = '#ffe28a';
        ctx.font = `700 ${NUMBER_PX}px ${UNIT_FONT}`;
        ctx.fillText(text, x + BOX_W / 2, y + BOX_H + BAR_ROW_H + 1);
        ctx.font = `700 9px ${UNIT_FONT}`;
      }
      // The box, about its centre: at rest as it always was, on the way to T2 smaller and fainter.
      if (boxAlpha * part > 0.01) {
        ctx.globalAlpha = boxAlpha * part;
        if (morph.scale === 1) boxArt(ctx, m, x, y, colorOf, flagOf, balls);
        else {
          // Shrinking, the box is a picture of itself, scaled smoothly. Scaling its parts would
          // make the pixels of the flag chip (drawn without smoothing) and of the hairlines snap
          // from one frame to the next: measured, a jump of 188 of 255.
          // Made at the scale of the device px the box is drawn in, and as far between two of
          // them as the box at rest: so at the morph's first frame the picture is the box
          // (PLAN 7.1l8). The art fills a part of it whose size is not whole device px (37.5 ×
          // 26.25 at a ratio of 1.25), drawn into the box's rectangle: drawn whole, the box was
          // 3 % short, and at 1.5 half a pixel off.
          const t = ctx.getTransform();
          const k = Math.max(1, t.a);
          const pad = spritePad(balls);
          const [dx, dy] = [t.a * (x - pad) + t.e, t.d * (y - pad) + t.f];
          const fx = Math.round((dx - Math.floor(dx)) * PHASE_STEPS) / PHASE_STEPS;
          const fy = Math.round((dy - Math.floor(dy)) * PHASE_STEPS) / PHASE_STEPS;
          const look = balls && m.target && m.target[0] < m.x ? -1 : 1;
          const key = `${m.nation}|${m.symbol}|${m.heroKind ?? -1}|${m.engaged ? 1 : 0}|${k}|${fx}|${fy}|${balls ? look : 0}`;
          let sprite = sprites.get(key);
          if (!sprite) sprites.set(key, (sprite = boxSprite(m, colorOf, flagOf, k, fx, fy, balls)));
          ctx.imageSmoothingEnabled = true;
          ctx.translate(x + BOX_W / 2, y + BOX_H / 2);
          ctx.scale(morph.scale, morph.scale);
          ctx.translate(-(x + BOX_W / 2), -(y + BOX_H / 2));
          const [sw, sh] = [(BOX_W + 2 * pad) * k + fx, (BOX_H + 2 * pad) * k + fy];
          ctx.drawImage(sprite, 0, 0, sw, sh, x - pad - fx / k, y - pad - fy / k, sw / k, sh / k);
          ctx.imageSmoothingEnabled = false;
        }
      }
      ctx.restore();
      // On the retreat (PLAN 7.4g2): a march like any other on the page until now.
      const back = members.some((f) => retreating.has(f));
      if (back && boxAlpha * part > 0.01) retreats.push({ px, py, x, y, alpha: boxAlpha * part, s: ms });
      const marked = picked !== 0 && members.includes(picked);
      if (marked && boxAlpha * part > 0.01) frames.push({ px, py, x, y, alpha: boxAlpha * part, s: ms });
      placed.push({ id: m.id, nation: m.nation, retreating: back && boxAlpha * part > 0.01, wx: m.x, wy: m.y, alpha: boxAlpha * part, bar, own: part, scale: morph.scale, x: px - (BOX_W / 2) * ms, y: py - (BOX_H / 2) * ms, w: BOX_W * ms, h: MARKER_H * ms, text, members, share, picked: marked, ...(heroOver >= 0 ? { covers: heroOver } : {}), ...(heroLine ? { orderFrom: heroLine } : m.wayShown && m.target ? { orderFrom: [fx, fy] as [number, number] } : {}) });
    }
  }
  // A retreat's badge on the box's top-left corner, above every box (the stack's tag is on the
  // right): a dark square with an orange « (PLAN 7.4g2).
  for (const r of retreats) {
    ctx.save();
    if (r.s !== 1) {
      ctx.translate(r.px, r.py);
      ctx.scale(r.s, r.s);
      ctx.translate(-r.px, -r.py);
    }
    ctx.globalAlpha = r.alpha;
    ctx.fillStyle = 'rgba(16, 18, 24, 0.92)';
    ctx.fillRect(r.x - 4, r.y - 6, 11, 11);
    ctx.strokeStyle = RETREAT_INK;
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x - 3.5, r.y - 5.5, 10, 10);
    ctx.fillStyle = RETREAT_INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('«', r.x + 1.5, r.y - 0.5);
    ctx.restore();
  }
  // The tags of the stacks, above every box: a neighbour's box must not hide how many a marker
  // stands for. On the corner of the box and not in its picture, which the morph into T2 keeps
  // by nation, symbol and state.
  for (const t of tags) {
    ctx.save();
    if (t.s !== 1) {
      ctx.translate(t.px, t.py);
      ctx.scale(t.s, t.s);
      ctx.translate(-t.px, -t.py);
    }
    ctx.globalAlpha = t.alpha;
    const tw = Math.ceil(ctx.measureText(t.text).width) + 5;
    const tx = t.x + BOX_W - tw + 4;
    const ty = t.y - 6;
    placed[t.of]!.tag = { x: t.px + (tx - t.px) * t.s, y: t.py + (ty - t.py) * t.s, w: tw * t.s, h: 11 * t.s };
    ctx.fillStyle = 'rgba(16, 18, 24, 0.92)';
    ctx.fillRect(tx, ty, tw, 11);
    ctx.strokeStyle = 'rgba(255, 226, 138, 0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, 10);
    ctx.fillStyle = '#ffe28a';
    ctx.fillText(t.text, tx + tw / 2, ty + 1.5);
    ctx.restore();
  }
  // The frame of the formation whose panel is open, above every box and clear of its own: the
  // red edge of one in contact stays. It goes with the box into T2 and does not shrink with it
  // (an edge that fades where it stands changes no pixel by its motion: ADR-71).
  for (const f of frames) {
    ctx.save();
    if (f.s !== 1) {
      ctx.translate(f.px, f.py);
      ctx.scale(f.s, f.s);
      ctx.translate(-f.px, -f.py);
    }
    ctx.globalAlpha = f.alpha;
    ctx.strokeStyle = PICKED_EDGE;
    ctx.lineWidth = 2;
    ctx.strokeRect(f.x - 3, f.y - 3, BOX_W + 6, BOX_H + 6);
    ctx.restore();
  }
  // Major Battles: crossed swords.
  ctx.globalAlpha = boxAlpha;
  ctx.strokeStyle = '#ffe28a';
  ctx.lineWidth = 2.2;
  for (let i = 0; i + 1 < majors.length; i += 2) {
    for (const off of offs) {
      const [bx, by] = worldToScreen(cam, majors[i]! + off, majors[i + 1]!, vw, vh);
      if (bx < -20 || by < -20 || bx > vw + 20 || by > vh + 20) continue;
      ctx.fillStyle = 'rgba(140, 20, 10, 0.85)';
      ctx.beginPath();
      ctx.arc(bx, by, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx - 6, by - 6);
      ctx.lineTo(bx + 6, by + 6);
      ctx.moveTo(bx + 6, by - 6);
      ctx.lineTo(bx - 6, by + 6);
      ctx.stroke();
    }
  }
  ctx.restore();
  lifts?.end();
  return placed;
}

/** The landing mark's colours (ADR-827): orange for a new landing, green for the one the division already has; each over a dark edge, to read on any land. */
export const LANDING_MARK_NEW = 'rgb(255, 120, 50)';
export const LANDING_MARK_SAME = 'rgb(80, 225, 120)';
const LANDING_MARK_EDGE = 'rgba(10, 16, 28, 0.85)';

/**
 * The landing an order over the sea under the cursor is for (ADR-827, ROADMAP R27b; `SeaHint`): a
 * dashed line from the landing's water to the land it lands on, an arrowhead and a ring there, in
 * orange, or in green when it is the landing the division already has (`same`), each over a dark
 * edge. The order is that landing, whatever cell the click names. With no copy of it on the screen (a unit's
 * zoom, ROADMAP R34k2; critic run 39, R39-N4: the tooltip pointed at a mark off the screen), an arrow at the
 * screen's edge points the way to it, in its colour: returned, its point in CSS px; else null.
 */
export function drawLandingMark(ctx: CanvasRenderingContext2D, mark: { water: number; land: number; same: boolean }, cam: Camera, geo: MapGeometry, vw: number, vh: number, scale = 1): { x: number; y: number } | null {
  const pt = (cell: number): [number, number] => [(cell % geo.w) + 0.5, Math.floor(cell / geo.w) + 0.5];
  const [wx, wy] = pt(mark.water);
  const [x0, ly] = pt(mark.land);
  const lx = geo.wrapX && Math.abs(x0 - wx) > geo.w / 2 ? x0 + (x0 < wx ? geo.w : -geo.w) : x0;
  const colour = mark.same ? LANDING_MARK_SAME : LANDING_MARK_NEW;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let shown = false;
  for (const off of itemOffsets(cam, geo, vw)) {
    const [ax, ay] = worldToScreen(cam, wx + off, wy, vw, vh);
    const [bx, by] = worldToScreen(cam, lx + off, ly, vw, vh);
    if (Math.max(ax, bx) < -30 || Math.min(ax, bx) > vw + 30 || Math.max(ay, by) < -30 || Math.min(ay, by) > vh + 30) continue;
    // Its ring or its line on the screen (a line across it counts).
    if ((bx >= 0 && bx <= vw && by >= 0 && by <= vh) || (ax >= 0 && ax <= vw && ay >= 0 && ay <= vh)) shown = true;
    const r = 11 * scale;
    const len = Math.hypot(bx - ax, by - ay);
    // Drawn twice: the dark edge, wider, then the colour on it.
    for (const [style, width] of [[LANDING_MARK_EDGE, 5.5], [colour, 2.5]] as const) {
      ctx.strokeStyle = style;
      ctx.fillStyle = style;
      ctx.lineWidth = width * scale;
      // The line stops at the ring, the arrowhead on it pointing ashore.
      if (len > r + 2) {
        const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
        const [ex, ey] = [bx - ux * r, by - uy * r];
        ctx.setLineDash([6 * scale, 4 * scale]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
        const h = 8 * scale;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - ux * h - uy * h * 0.6, ey - uy * h + ux * h * 0.6);
        ctx.lineTo(ex - ux * h + uy * h * 0.6, ey - uy * h - ux * h * 0.6);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by, 2.5 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (shown) {
    ctx.restore();
    return null;
  }
  // Off the screen: the way to its landing from the screen's middle, an arrow at the edge.
  const at = worldToScreen(cam, lx, ly, vw, vh);
  const ty = at[1];
  let tx = at[0];
  if (geo.wrapX) {
    const span = geo.w * cam.scale;
    tx -= span * Math.round((tx - vw / 2) / span);
  }
  const [mx, my] = [vw / 2, vh / 2];
  const [dx, dy] = [tx - mx, ty - my];
  const pad = 26 * scale;
  const k = Math.min(Math.abs(dx) > 0 ? (vw / 2 - pad) / Math.abs(dx) : Infinity, Math.abs(dy) > 0 ? (vh / 2 - pad) / Math.abs(dy) : Infinity);
  const [px, py] = [mx + dx * k, my + dy * k];
  const len = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / len, dy / len];
  const h = 14 * scale;
  for (const [style, width] of [[LANDING_MARK_EDGE, 5.5], [colour, 2.5]] as const) {
    ctx.strokeStyle = style;
    ctx.fillStyle = style;
    ctx.lineWidth = width * scale;
    ctx.beginPath();
    ctx.moveTo(px + ux * h, py + uy * h);
    ctx.lineTo(px - ux * h * 0.4 - uy * h * 0.8, py - uy * h * 0.4 + ux * h * 0.8);
    ctx.lineTo(px - ux * h * 0.4 + uy * h * 0.8, py - uy * h * 0.4 - ux * h * 0.8);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
  return { x: px, y: py };
}

/**
 * The voyages over the sea (ROADMAP R17c; `Snapshot.voyages`, VOYAGE_STRIDE each): for each
 * formation `shown` says, a dashed line from where the sea leg starts (its port's water, or its
 * transports at sea) to the landing's water and on to the land it lands on, and a ring on that
 * land, the landing point.
 */
export function drawVoyages(ctx: CanvasRenderingContext2D, voyages: Float32Array, stride: number, shown: (id: number) => boolean, cam: Camera, geo: MapGeometry, vw: number, vh: number, scale = 1): void {
  if (voyages.length === 0) return;
  const offs = itemOffsets(cam, geo, vw);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i + stride <= voyages.length; i += stride) {
    if (!shown(voyages[i]!)) continue;
    const line = [voyages[i + 2]!, voyages[i + 3]!, voyages[i + 4]!, voyages[i + 5]!, voyages[i + 6]!, voyages[i + 7]!];
    // Unwrapped on a looping map: each point on the near side of the one before.
    for (let k = 2; k < line.length; k += 2) if (geo.wrapX && Math.abs(line[k]! - line[k - 2]!) > geo.w / 2) line[k] = line[k]! + (line[k]! < line[k - 2]! ? geo.w : -geo.w);
    for (const off of offs) {
      const pts: [number, number][] = [];
      for (let k = 0; k < line.length; k += 2) pts.push(worldToScreen(cam, line[k]! + off, line[k + 1]!, vw, vh));
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      if (Math.max(...xs) < 0 || Math.min(...xs) > vw || Math.max(...ys) < 0 || Math.min(...ys) > vh) continue;
      // Drawn twice (ROADMAP R89c: with the movement arrows' dark rim, as the landing's mark has it): the dark edge,
      // wider, then the colour on it.
      for (const [style, width] of [[LANDING_MARK_EDGE, 4.5], ['rgba(232, 244, 255, 0.95)', 2]] as const) {
        ctx.strokeStyle = style;
        ctx.fillStyle = style;
        ctx.lineWidth = width * scale;
        ctx.setLineDash([6 * scale, 4 * scale]);
        ctx.beginPath();
        ctx.moveTo(pts[0]![0], pts[0]![1]);
        for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
        ctx.stroke();
        ctx.setLineDash([]);
        const [lx, ly] = pts[pts.length - 1]!;
        ctx.beginPath();
        ctx.arc(lx, ly, 5 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lx, ly, 1.5 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
