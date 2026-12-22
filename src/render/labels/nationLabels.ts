/**
 * Curved nation names (SPEC §8 Labels, PLAN 1.29) on a Canvas2D overlay: glyphs placed one by one
 * along the worker's label Bézier (ADR-40: Canvas2D instead of an MSDF atlas; crisp text in any
 * script, ~100 labels well under a millisecond).
 *
 * `layoutNationLabels` is pure (DOM-free apart from the injected text measurer): font size fits
 * the territory (≤ 2 × half-thickness, the text ≤ the curve length), labels below MIN_PX or
 * outside the view are dropped, and glyph circles collide greedily in area order (largest first).
 *
 * A name is a state, not a function of the zoom (PLAN 2.7e): it comes in when its size reaches
 * MIN_PX and no larger name is in its way, goes out below MIN_PX ÷ ZOOM_HYSTERESIS or when one
 * is, and a change is a fade in time. The view holds the states and tells the layout what is on.
 *
 * A nation's name is one thing (PLAN 2.7k): the copies of it that a looping map shows near its
 * seam share one state, by the nation. (By nation and wrap offset, the state was lost where the
 * camera's x wraps: a name held on by the hysteresis went out in one frame at the date line.)
 */
import { worldToScreen, wrapOffsets, type Camera, type MapGeometry } from '../camera';
import { bezierAt, LABEL_STRIDE, LabelField } from '../../shared/nationLabels';
import { ZOOM_HYSTERESIS, type SwitchBank, type SwitchState } from '../timing';
import { NAME_WEIGHT } from './fonts';

export const MIN_PX = 9;
export const MAX_PX = 64;

/** Average advance of a capital as a share of the font size (initial fit before measuring). */
const ADVANCE = 0.7;

/**
 * Space added after each letter but the last, as a share of the font size (PLAN 7.4a, ADR-440):
 * AoC's names are capitals spaced apart, over the land as a mark of the land, not as a caption.
 */
export const TRACKING = 0.1;

/** The width of the edge drawn round a letter, as a share of the font size. */
export const EDGE = 0.09;

export interface PlacedGlyph {
  ch: string;
  x: number;
  y: number;
  angle: number;
}

export interface PlacedNationLabel {
  /** The nation. A looping map can show two copies of a name near its seam: two labels of one id. */
  id: number;
  /** Its name's state: the nation and the copy of the map it is on (`nationNameKey`, PLAN 7.4f45). */
  key: number;
  text: string;
  fontPx: number;
  area: number;
  glyphs: PlacedGlyph[];
  /** Whether the baseline bends (control point off the chord by > 3% of its length). */
  curved: boolean;
  /** From the layout: 1 wanted, 0 not (it is placed because it still fades out). From the view: the opacity drawn. */
  alpha: number;
}

export type Measure = (text: string, fontPx: number) => number;

/**
 * The key of nation `id`'s name on the copy of the map whose control point stands at `x` cells
 * (unfolded): the nation, and how many map widths that copy is from the camera (PLAN 7.4f45). Each
 * copy has its own switch: one copy in a larger name's way went out in one frame while the other
 * kept their one switch on. By the camera, not by the wrap offset: the camera folds its x at the
 * seam, and a copy in view keeps its key (as a capital flag's, PLAN 7.4f44).
 */
export function nationNameKey(id: number, x: number, camX: number, w: number): number {
  return id * 64 + Math.round((x - camX) / w) + 32;
}

/** How far past the view's edges the copies of a name are laid out, px: about the half of the longest name's curve. */
export const NAME_MARGIN_PX = 600;

/** What the view knows of each name, by its copy (`nationNameKey`), from the frames before (none: a layout at rest). */
export type NameState = SwitchState<number>;
const AT_REST: NameState = { held: () => false, visible: () => false };

export function layoutNationLabels(
  data: Float64Array,
  names: readonly string[],
  cam: Camera,
  geo: MapGeometry,
  viewW: number,
  viewH: number,
  measure: Measure,
  state: NameState = AT_REST,
  caps: (text: string) => string = (text) => text.toLocaleUpperCase(),
): PlacedNationLabel[] {
  const n = data.length / LABEL_STRIDE;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => data[b * LABEL_STRIDE + LabelField.area]! - data[a * LABEL_STRIDE + LabelField.area]! || a - b);
  const placed: PlacedNationLabel[] = [];
  const occupied: { x: number; y: number; r: number }[] = [];
  // The copies within NAME_MARGIN_PX of the view (PLAN 7.4f45): a name whose curve crosses the seam
  // reaches into the view from the copy beyond it. Each copy has its switch; one wholly out of the
  // view is left out below.
  const offsets = wrapOffsets(cam, geo, viewW, NAME_MARGIN_PX / cam.scale);
  for (const i of order) {
    const o = i * LABEL_STRIDE;
    const text = names[i] ?? '';
    if (!text) continue;
    // Drawn in capitals, spaced: the label keeps the name (what a name is, for the view and the
    // tests), its glyphs are the capitals.
    const shown = caps(text);
    const letters = [...shown].length;
    const wide = (px: number): number => measure(shown, px) + TRACKING * px * (letters - 1);
    const id = data[o + LabelField.id]!;
    const thick = data[o + LabelField.thickness]! * cam.scale;
    const len = data[o + LabelField.length]! * cam.scale;
    let fontPx = Math.min(MAX_PX, 2 * thick, len / ((ADVANCE + TRACKING) * letters));
    let width = 0;
    if (fontPx >= MIN_PX / ZOOM_HYSTERESIS) {
      width = wide(fontPx);
      if (width > len) {
        fontPx *= len / width;
        width = wide(fontPx);
      }
    }
    for (const off of offsets) {
      const key = geo.wrapX ? nationNameKey(id, data[o + LabelField.cx]! + off, cam.cx, geo.w) : nationNameKey(id, 0, 0, 1);
      const fits = fontPx >= (state.held(key) ? MIN_PX / ZOOM_HYSTERESIS : MIN_PX);
      const lingers = state.visible(key);
      const pts: [number, number][] = [];
      for (const k of [LabelField.x0, LabelField.cx, LabelField.x2]) pts.push(worldToScreen(cam, data[o + k]! + off, data[o + k + 1]!, viewW, viewH));
      const [p0, c, p2] = pts as [[number, number], [number, number], [number, number]];
      if (!fits && !lingers) {
        // Too small to show, and nothing of it on screen. In view, the view is told: such a name
        // fades in when the zoom brings it, where one that a pan brings is there at once.
        if (state.hidden && pts.some(([x, y]) => x >= 0 && x <= viewW && y >= 0 && y <= viewH)) state.hidden(key);
        continue;
      }
      // A name that only fades out is drawn at the size it has, however small.
      const px = Math.max(fontPx, 2);
      const w = fits ? width : wide(px);
      // Arc-length table along the screen curve.
      const N = 48;
      const cum = new Float64Array(N + 1);
      const xs = new Float64Array(N + 1);
      const ys = new Float64Array(N + 1);
      for (let k = 0; k <= N; k++) {
        [xs[k], ys[k]] = bezierAt(p0[0], p0[1], c[0], c[1], p2[0], p2[1], k / N);
        if (k > 0) cum[k] = cum[k - 1]! + Math.hypot(xs[k]! - xs[k - 1]!, ys[k]! - ys[k - 1]!);
      }
      const total = cum[N]!;
      if (xs.every((x) => x < -px || x > viewW + px) || ys.every((y) => y < -px || y > viewH + px)) continue;
      const at = (s: number): [number, number, number] => {
        let k = 1;
        while (k < N && cum[k]! < s) k++;
        const f = (s - cum[k - 1]!) / Math.max(1e-9, cum[k]! - cum[k - 1]!);
        return [xs[k - 1]! + (xs[k]! - xs[k - 1]!) * f, ys[k - 1]! + (ys[k]! - ys[k - 1]!) * f, Math.atan2(ys[k]! - ys[k - 1]!, xs[k]! - xs[k - 1]!)];
      };
      const glyphs: PlacedGlyph[] = [];
      let s = (total - w) / 2;
      for (const ch of shown) {
        const adv = measure(ch, px);
        const [x, y, angle] = at(s + adv / 2);
        glyphs.push({ ch, x, y, angle });
        s += adv + TRACKING * px;
      }
      const r = px * 0.5;
      const free = !glyphs.some((g) => occupied.some((q) => (q.x - g.x) * (q.x - g.x) + (q.y - g.y) * (q.y - g.y) < (q.r + r) * (q.r + r)));
      const want = fits && free;
      if (!want && !lingers) {
        if (state.hidden) state.hidden(key); // in view, in the way of a larger name
        continue;
      }
      if (want) for (const g of glyphs) occupied.push({ x: g.x, y: g.y, r });
      const chordX = p2[0] - p0[0];
      const chordY = p2[1] - p0[1];
      const chord = Math.hypot(chordX, chordY);
      const off2 = Math.abs((c[0] - p0[0]) * chordY - (c[1] - p0[1]) * chordX) / Math.max(1e-9, chord);
      placed.push({ id, key, text, fontPx: px, area: data[o + LabelField.area]!, glyphs, curved: off2 > 0.03 * chord, alpha: want ? 1 : 0 });
    }
  }
  return placed;
}

/**
 * The names of a frame laid out at another camera, carried to this one (fingers pinching, ADR-1248): each glyph where
 * `map` takes its point and its size × `k`, the camera's zoom over the other's. No name comes in, goes out or moves
 * along its curve under the fingers; the layout of the frame after the lift places them for its zoom.
 */
export function movedNationLabels(labels: readonly PlacedNationLabel[], map: (x: number, y: number) => [number, number], k: number): PlacedNationLabel[] {
  return labels.map((l) => ({
    ...l,
    fontPx: l.fontPx * k,
    glyphs: l.glyphs.map((g) => {
      const [x, y] = map(g.x, g.y);
      return { ...g, x, y };
    }),
  }));
}

/**
 * The names of a frame at `now` with the opacity of each: the layout is told what the bank
 * holds, and the bank what the layout wants, a switch a copy of a name (PLAN 7.4f45: one a nation
 * left a copy in a larger name's way out in one frame, while the other was wanted).
 */
export function fadeNationLabels(bank: SwitchBank<number>, now: number, layout: (state: NameState) => PlacedNationLabel[]): PlacedNationLabel[] {
  const held = bank.frame(now);
  const hidden = new Set<number>();
  const labels = layout({ held: held.held, visible: held.visible, hidden: (id) => void hidden.add(id) });
  const wanted = new Map<number, boolean>();
  for (const l of labels) wanted.set(l.key, (wanted.get(l.key) ?? false) || l.alpha > 0);
  // In view with nothing to show: off, so that it fades in when the zoom brings it.
  for (const key of hidden) if (!wanted.has(key)) bank.value(key, false);
  const opacity = new Map<number, number>();
  for (const [key, want] of wanted) opacity.set(key, bank.value(key, want));
  for (const l of labels) l.alpha = opacity.get(l.key)!;
  bank.end();
  return labels;
}

/**
 * Steps of the font sizes the names are drawn at: 4 an octave, 19 % apart (8 until ADR-1255). Each step a zoom passes
 * makes every letter of every name in view anew, in each nation's ink: at far zoom on a phone some 40 letters of up to
 * 64 px at each step, 8 an octave.
 */
const LADDER_STEPS = 4;

/**
 * The size of the ladder at or above `px` (ADR-1255; the nearest until then), in hundredths of a px (as the font is
 * written): a glyph is drawn from a bitmap as large or larger, so it is only ever scaled down, by 19 % at most, and
 * stays sharp.
 */
export function ladderPx(px: number): number {
  return Math.round(100 * 2 ** (Math.ceil(Math.log2(px) * LADDER_STEPS - 1e-9) / LADDER_STEPS)) / 100;
}

/** The size of the ladder `steps` steps from the one at or above `px` (the sizes a zoom from there asks for next). */
export function ladderStepPx(px: number, steps: number): number {
  return Math.round(100 * 2 ** ((Math.ceil(Math.log2(px) * LADDER_STEPS - 1e-9) + steps) / LADDER_STEPS)) / 100;
}

/** The colours a name is drawn in: its letters and their edge, as CSS colours. */
export interface NameInk {
  fill: string;
  edge: string;
}

/** Neither of a nation's colour: dark letters with a light edge. */
const PLAIN_INK: NameInk = { fill: 'rgba(20, 22, 30, 0.82)', edge: 'rgba(255, 255, 255, 0.55)' };

/**
 * Over this luminance a nation's colour is light, and its name dark on it: white letters on it
 * would be told from the land by less than the names were before ROADMAP R92a (a contrast of 2).
 */
export const LIGHT_NATION = 0.45;
/** A name's letters: how whole, and the shade of its land its edge (or, on a light land, its letters) is. */
export const NAME_ALPHA = 0.92;
export const NAME_SHADE = 0.3;

/** The luminance of a colour (0xRRGGBB), 0 to 1, as the contrast of two colours is reckoned. */
export function luminance(rgb: number): number {
  const lin = (v: number): number => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin((rgb >> 16) & 255) + 0.7152 * lin((rgb >> 8) & 255) + 0.0722 * lin(rgb & 255);
}

/**
 * A name's ink from its nation's colour (0xRRGGBB; ROADMAP R92a, ADR-1081, the user's decision
 * of ADR-1073: "white capitals with a soft shadow"): white letters with an edge of a deep shade of
 * the land's own colour, which is the shadow that tells them from the land and from a pale arrow
 * under them. Over a light land (Japan's, Austria's: `LIGHT_NATION`) the other way round, the
 * letters that deep shade and the edge white. The nation's own colour in every map mode, as its
 * markers have it (PLAN 2.7i). Until R92a a name was a darker shade of its land with a lighter
 * edge (PLAN 7.4a, ADR-440).
 */
export function nameInk(rgb: number): NameInk {
  const c = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255] as const;
  const deep = c.map((v) => Math.round(v * NAME_SHADE));
  const css = (v: readonly number[], a: number): string => `rgba(${v[0]}, ${v[1]}, ${v[2]}, ${a})`;
  const white = [255, 255, 255];
  return luminance(rgb) > LIGHT_NATION ? { fill: css(deep, NAME_ALPHA), edge: css(white, 0.6) } : { fill: css(white, NAME_ALPHA), edge: css(deep, 0.8) };
}

/** Over this luminance a land takes the map's dark ink, under it white: there the two read alike, and neither is under 3:1 on any land of any mode (R473). */
export const LIGHT_LAND = 0.24;
/**
 * The printed map's lettering: its ink with a rim of its paper, and white with a rim of its ink. Solid: what a letter lets
 * through is its own rim. The two for every land, so that a letter is drawn once a size whatever the land: with a rim of its
 * land's shade (`nameInk`) each name was drawn anew as incomes moved its land's green.
 */
export const PRINT_INK: NameInk = { fill: 'rgba(46, 44, 40, 1)', edge: 'rgba(255, 253, 246, 0.7)' };
export const PRINT_WHITE: NameInk = { fill: 'rgba(255, 255, 255, 1)', edge: 'rgba(46, 44, 40, 0.8)' };

/**
 * A name's ink in a map mode that prints the land in other colours than its nations' own (0xRRGGBB, the land's; ROADMAP
 * R473): the map's ink on a light land, white on a dark one, so that the names on one colour are in one ink. By
 * its nation's own colour (`nameInk`) the names were white on the paper of the air's and the sea's modes.
 */
export function landInk(land: number): NameInk {
  return luminance(land) > LIGHT_LAND ? PRINT_INK : PRINT_WHITE;
}
/** What a name's ink is told by: its nation's colour, or an ink of its own; undefined: the plain one. */
export type InkOf = (id: number) => number | NameInk | undefined;
const inkOf = (c: number | NameInk | undefined): NameInk => (c === undefined ? PLAIN_INK : typeof c === 'number' ? nameInk(c) : c);

/** The canvas the glyphs are drawn into once, and its 2D context. */
export interface SpriteCanvas {
  canvas: CanvasImageSource;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
}

/**
 * A glyph drawn once: where it is in the atlas (device px), where in that box its point is (`ox`, `oy`: the middle of
 * the box where the glyph could not be measured), and the ladder size it was drawn at (another than the one asked
 * for when it stands in for that one, `GlyphSprites.get`).
 */
export interface Sprite {
  /** The atlas's page the glyph is on (ADR-1260), and its box on that page. */
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  size: number;
}

/**
 * New glyphs made in a frame (ADR-1255); past them, a glyph already made at another size stands in for one not made
 * yet, scaled to the size asked for, and the frames after make the rest. A zoom's change of step at far zoom asked for
 * some 40 glyphs of up to 64 px in one frame, stroked and filled as text: a frame of a few hundred ms on a phone.
 */
export const GLYPHS_A_FRAME = 8;
/**
 * New glyphs made in a frame on a touch screen (ADR-1258). The user's iPhone after ADR-1257: slow frames of 72 to 209
 * ms each followed 8 to 24 glyphs made, while the frame's code drawing them took 2 ms at most: the phone draws them
 * after the frame's code, some 7 to 9 ms a glyph. A frame of 3 is some 25 ms.
 */
export const PHONE_GLYPHS_A_FRAME = 3;

/**
 * Glyphs made ahead in a frame the view does not draw (ADR-1257): the letters of the names last drawn at the ladder's
 * sizes a step and two above and below theirs, the sizes a zoom from there asks for first. On the user's iPhone after ADR-1255
 * every slow frame left (65 to 185 ms) followed 7 to 22 glyphs made; made while the map stands still, a zoom finds
 * them made.
 */
export const GLYPHS_AHEAD = 1;
/** Glyphs are made ahead while the atlas is filled less than this (its shelves' height): room stays for the view's own. */
export const AHEAD_FILL = 0.7;

/** The atlas's side, device px: a few ladder steps of the names of a view at a DPR of 2. */
export const ATLAS_PX = 2048;
/**
 * The height of a page of the atlas (ADR-1260): the atlas is ATLAS_PX / PAGE_PX canvases of ATLAS_PX by PAGE_PX, each its
 * own texture, and no glyph's box crosses from one to the next. The user's iPhone after ADR-1258: slow frames of 72 to 79
 * ms after 4 to 8 glyphs, of which the frame's code drawing them took 1 ms at most. One canvas of 2048 px a side is 16 MB
 * the browser sends to the GPU again when a glyph is added to it, and a glyph was added between the pieces drawn from it,
 * so it went once a glyph; a page is 2 MB.
 */
export const PAGE_PX = 256;
/** The atlas's pages. */
export const ATLAS_PAGES = ATLAS_PX / PAGE_PX;

/**
 * Each glyph of the names drawn once per letter, ladder size, ink and device scale into one
 * atlas, and then as a piece of it (PLAN 7.4f29). A glyph stroked and filled as text at its angle
 * each frame was outlined anew by the browser each frame (no cache holds a glyph at an angle):
 * in a zoom from the world to T1, 12 to 17 frames of some 215 missed the display's 60 Hz, none
 * with the names laid out and not drawn (PLAN 7.1l5, ADR-414 g). A canvas a glyph, tried first,
 * did as badly: a small canvas is kept off the GPU and sent to it at each draw. One canvas is
 * one texture, sent when a glyph is added. Shelves of glyphs, filled left to right; a glyph
 * that does not fit starts the atlas again.
 */
export class GlyphSprites {
  private readonly sprites = new Map<string, Sprite>();
  /** The sprites of each glyph, ink, scale and font, at whatever sizes they were made (stand-ins, ADR-1255). */
  private readonly sizes = new Map<string, Sprite[]>();
  /** Glyphs made since `frame`. */
  private madeNow = 0;
  /** The glyphs a frame may make (`PHONE_GLYPHS_A_FRAME` on a touch screen). */
  perFrame = GLYPHS_A_FRAME;
  /** Main-thread ms spent drawing glyphs into the atlas, all told (the timings on screen, ADR-1258). */
  ms = 0;
  /** The atlas's pages, made as the shelves reach them; none: no canvas here (ADR-1260). */
  private readonly pages: SpriteCanvas[] = [];
  private noCanvas = false;
  /** Called as a full atlas starts again, before it is wiped: the pieces got from it are drawn first (ADR-1260). */
  beforeRestart: (() => void) | null = null;
  private shelfX = 0;
  private shelfY = 0;
  private shelfH = 0;
  /** Glyphs drawn into the atlas for a frame, made ahead (`ahead`), and times the atlas started again (tests). */
  made = 0;
  madeAhead = 0;
  restarts = 0;
  /** The names last drawn (`drawAsSprites`), whose glyphs at the next sizes `ahead` makes. */
  drawn: { labels: readonly PlacedNationLabel[]; font: string; colourOf: InkOf; scale: number } | null = null;
  /** The glyphs to make ahead for `drawn`, and how far `ahead` has gone through them. */
  private wish: { ch: string; size: number; font: string; ink: NameInk; scale: number }[] = [];
  private wishFor: string | null = null;
  private wishAt = 0;

  constructor(
    private readonly make: (w: number, h: number) => SpriteCanvas | null = defaultSpriteCanvas,
    private readonly clock: () => number = () => (typeof performance === 'undefined' ? 0 : performance.now()),
  ) {}

  get size(): number {
    return this.sprites.size;
  }

  /** The page of the atlas a sprite is on. */
  canvasOf(sp: Sprite): CanvasImageSource {
    return this.pages[sp.page]!.canvas;
  }

  /** Pages of the atlas made (tests). */
  get pageCount(): number {
    return this.pages.length;
  }

  /** The atlas's page `i`, made where it is not yet; null: no canvas here. */
  private page(i: number): SpriteCanvas | null {
    if (this.noCanvas) return null;
    while (this.pages.length <= i) {
      const c = this.make(ATLAS_PX, PAGE_PX);
      if (!c) {
        this.noCanvas = true;
        return null;
      }
      this.pages.push(c);
    }
    return this.pages[i]!;
  }

  /**
   * Where a glyph of `w` by `h` goes as the shelves stand (ADR-1260): on the shelf begun where it fits beside its glyphs
   * and in its page, else on a new shelf below, else at the top of the next page; y is down the whole atlas.
   */
  private place(w: number, h: number): { x: number; y: number; newShelf: boolean } {
    if (this.shelfX + w <= ATLAS_PX && (this.shelfY % PAGE_PX) + h <= PAGE_PX) return { x: this.shelfX, y: this.shelfY, newShelf: false };
    let y = this.shelfY + this.shelfH;
    if ((y % PAGE_PX) + h > PAGE_PX) y = (Math.floor(y / PAGE_PX) + 1) * PAGE_PX;
    return { x: 0, y, newShelf: true };
  }

  /** A frame begins: `perFrame` glyphs may be made in it. */
  frame(): void {
    this.madeNow = 0;
  }

  /**
   * The glyph `ch` at `size` px (a ladder size) in `ink`, at `scale` device px a CSS px; null: no canvas here. Past
   * GLYPHS_A_FRAME glyphs made since `frame`, the glyph made at the nearest other size stands in for one not made yet
   * (its `size` tells), where there is one.
   */
  get(ch: string, size: number, font: string, ink: NameInk, scale: number): Sprite | null {
    const key = `${ch}|${size}|${ink.fill}|${ink.edge}|${scale}|${font}`;
    const had = this.sprites.get(key);
    if (had) return had;
    const kin = `${ch}|${ink.fill}|${ink.edge}|${scale}|${font}`;
    if (this.madeNow >= this.perFrame) {
      let near: Sprite | undefined;
      for (const sp of this.sizes.get(kin) ?? []) if (!near || Math.abs(Math.log(sp.size / size)) < Math.abs(Math.log(near.size / size))) near = sp;
      if (near) return near;
    }
    const t0 = this.clock();
    const sp = this.draw(ch, size, font, ink, scale, true);
    this.ms += this.clock() - t0;
    if (sp) {
      this.made++;
      this.madeNow++;
    }
    return sp;
  }

  /**
   * Up to `most` glyphs made ahead (ADR-1257): the letters of the names last drawn at the ladder's sizes a step above and
   * below theirs, the larger first, then two steps, while the atlas has room (AHEAD_FILL) and without starting it again. For a frame
   * the view does not draw; returns how many were made.
   */
  ahead(most = GLYPHS_AHEAD): number {
    const d = this.drawn;
    if (!d || this.pages.length === 0) return 0;
    // The names and their sizes: a new layout of the same names at the same sizes (a pan, a running game's frames) asks
    // for the same glyphs, and the list is not made again.
    let sig = `${d.font}|${d.scale}`;
    for (const l of d.labels) {
      if (l.alpha <= 0) continue;
      const ink = inkOf(d.colourOf(l.id));
      sig += `|${l.id}:${ladderPx(l.fontPx)}${ink.fill}${ink.edge}`;
    }
    if (this.wishFor !== sig) {
      this.wishFor = sig;
      this.wishAt = 0;
      this.wish = [];
      const seen = new Set<string>();
      for (const steps of [1, -1, 2, -2]) {
        for (const l of d.labels) {
          if (l.alpha <= 0) continue;
          const size = ladderStepPx(l.fontPx, steps);
          if (size > ladderPx(MAX_PX) || size < ladderPx(MIN_PX / ZOOM_HYSTERESIS)) continue;
          const ink = inkOf(d.colourOf(l.id));
          for (const g of l.glyphs) {
            const key = `${g.ch}|${size}|${ink.fill}|${ink.edge}|${d.scale}|${d.font}`;
            if (seen.has(key)) continue;
            seen.add(key);
            this.wish.push({ ch: g.ch, size, font: d.font, ink, scale: d.scale });
          }
        }
      }
    }
    let n = 0;
    while (n < most && this.wishAt < this.wish.length) {
      if (this.shelfY + this.shelfH > ATLAS_PX * AHEAD_FILL) return n;
      const w = this.wish[this.wishAt++]!;
      if (this.sprites.has(`${w.ch}|${w.size}|${w.ink.fill}|${w.ink.edge}|${w.scale}|${w.font}`)) continue;
      if (!this.draw(w.ch, w.size, w.font, w.ink, w.scale, false)) return n;
      this.madeAhead++;
      n++;
    }
    return n;
  }

  /** Draws the glyph into the atlas; `mayRestart` false: none where it does not fit as the atlas stands. */
  private draw(ch: string, size: number, font: string, ink: NameInk, scale: number, mayRestart: boolean): Sprite | null {
    const key = `${ch}|${size}|${ink.fill}|${ink.edge}|${scale}|${font}`;
    const kin = `${ch}|${ink.fill}|${ink.edge}|${scale}|${font}`;
    const first = this.page(0);
    if (!first) return null;
    let g = first.ctx;
    const line = Math.max(1.5, size * EDGE);
    g.font = `${NAME_WEIGHT} ${size}px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // The glyph's own box (ADR-1255), its edge and a px round it: until then a capital's box was taken for every
    // letter, 1.3 em by 1.5, and at far zoom a 2048 px atlas held some 90 glyphs of 64 px, fewer than a view asks for
    // across a few steps of a zoom; it started again every two or three of them, and made all the letters anew.
    const m = typeof g.measureText === 'function' ? g.measureText(ch) : undefined;
    const ok = m !== undefined && [m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent].every((v) => Number.isFinite(v));
    let w: number;
    let h: number;
    let ox: number;
    let oy: number;
    if (ok) {
      const left = Math.ceil((Math.max(0, m.actualBoundingBoxLeft) + line) * scale) + 2;
      const up = Math.ceil((Math.max(0, m.actualBoundingBoxAscent) + line) * scale) + 2;
      w = left + Math.ceil((Math.max(0, m.actualBoundingBoxRight) + line) * scale) + 2;
      h = up + Math.ceil((Math.max(0, m.actualBoundingBoxDescent) + line) * scale) + 2;
      ox = left;
      oy = up;
    } else {
      // Unmeasured: a capital's box and the edge round it, with room: letters are about 0.6 to 1 em wide.
      w = Math.ceil((size * 1.3 + line * 2) * scale) + 2;
      h = Math.ceil((size * 1.5 + line * 2) * scale) + 2;
      ox = w / 2;
      oy = h / 2;
    }
    if (w > ATLAS_PX || h > PAGE_PX) return null;
    let at = this.place(w, h);
    if (!mayRestart && at.y + h > ATLAS_PX) return null;
    if (at.y + h > ATLAS_PX) {
      this.beforeRestart?.();
      // Full: everything goes, and the glyphs of this frame are drawn again as they come.
      this.sprites.clear();
      this.sizes.clear();
      this.shelfX = this.shelfY = this.shelfH = 0;
      this.restarts++;
      this.wishFor = null;
      // And the atlas is wiped (ROADMAP R92a): a new glyph cleared its own box alone, and beside and below it stood
      // what was there before, read across the box's side by a piece drawn at an angle until the next glyph took the
      // place: a sliver of a letter for one frame, a pop of 59 of 255.
      for (const p of this.pages) {
        p.ctx.setTransform(1, 0, 0, 1, 0, 0);
        p.ctx.clearRect(0, 0, ATLAS_PX, PAGE_PX);
      }
      at = { x: 0, y: 0, newShelf: true };
    }
    if (at.newShelf) {
      this.shelfY = at.y;
      this.shelfH = 0;
    }
    const pi = Math.floor(at.y / PAGE_PX);
    const pg = this.page(pi);
    if (!pg) return null;
    g = pg.ctx;
    const sp: Sprite = { page: pi, x: at.x, y: at.y - pi * PAGE_PX, w, h, ox, oy, size };
    this.shelfX = at.x + w;
    this.shelfH = Math.max(this.shelfH, h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(sp.x, sp.y, w, h);
    // Drawn inside its box and a px clear of its sides (ROADMAP R92a): a piece drawn at an angle reads a px across
    // its box's side, and nothing of a letter is to stand there, its own or its neighbour's.
    g.save();
    g.beginPath();
    g.rect(sp.x + 1, sp.y + 1, w - 2, h - 2);
    g.clip();
    g.setTransform(scale, 0, 0, scale, sp.x + ox, sp.y + oy);
    g.font = `${NAME_WEIGHT} ${size}px ${font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = line;
    g.strokeStyle = ink.edge;
    g.fillStyle = ink.fill;
    g.strokeText(ch, 0, 0);
    g.fillText(ch, 0, 0);
    g.restore();
    this.sprites.set(key, sp);
    const kins = this.sizes.get(kin);
    if (kins) kins.push(sp);
    else this.sizes.set(kin, [sp]);
    return sp;
  }
}

/** A canvas element (on the GPU at this size), else an OffscreenCanvas, else none (node). */
function defaultSpriteCanvas(w: number, h: number): SpriteCanvas | null {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    return ctx ? { canvas, ctx } : null;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    return ctx ? { canvas, ctx } : null;
  }
  return null;
}

/** A box of the view something stands in over the names (a counter, a flag, a God figure), CSS px. */
export interface NameCover {
  x: number;
  y: number;
  w: number;
  h: number;
  /** How much of it is there, 0..1 (one that fades in or out); none given: all of it. A letter gives way by as much. */
  alpha?: number;
}

/** How much of a letter that lies wholly under a cover is left (ROADMAP R441). */
export const COVERED_ALPHA = 0.18;

/**
 * How much of a letter at (`x`, `y`) of a name `fontPx` high is drawn with `covers` over the names (ROADMAP R441):
 * 1 clear of them all, `COVERED_ALPHA` with half its box or more under one, between by the share under the one
 * that hides most of it. The box is the letter's upright one (0.8 of its height wide): a name's bend is slight.
 */
export function coverAlpha(x: number, y: number, fontPx: number, covers: readonly NameCover[]): number {
  const hw = fontPx * 0.4;
  const hh = fontPx * 0.5;
  let most = 0;
  for (const c of covers) {
    const ox = Math.min(x + hw, c.x + c.w) - Math.max(x - hw, c.x);
    if (ox <= 0) continue;
    const oy = Math.min(y + hh, c.y + c.h) - Math.max(y - hh, c.y);
    if (oy <= 0) continue;
    most = Math.max(most, ((ox * oy) / (4 * hw * hh)) * (c.alpha ?? 1));
  }
  return 1 - (1 - COVERED_ALPHA) * Math.min(1, most * 2);
}

/**
 * Draws placed labels at their opacity, each in its nation's ink (`colourOf` none: the plain ink).
 * A letter under one of `covers` is drawn faint (`coverAlpha`).
 * With `sprites`, each glyph as its bitmap of the ladder size (PLAN 7.4f29); without, or where no
 * canvas can be made, as text.
 */
export function drawNationLabels(ctx: CanvasRenderingContext2D, labels: readonly PlacedNationLabel[], font: string, colourOf: InkOf = () => undefined, sprites?: GlyphSprites, held?: Map<number, number>, covers: readonly NameCover[] = []): void {
  if (sprites && drawAsSprites(ctx, labels, font, colourOf, sprites, held, covers)) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const l of labels) {
    if (l.alpha <= 0) continue;
    ctx.globalAlpha = l.alpha;
    // The font at a size of the ladder, the rest of the size by the transform: in a zoom each
    // frame's sizes are new, and the browser made each glyph's outline anew at each (frames of
    // 50 to 60 ms from the world to T1; PLAN 7.1l5). The glyphs are where and as large as before.
    const size = ladderPx(l.fontPx);
    const k = l.fontPx / size;
    ctx.font = `${NAME_WEIGHT} ${size}px ${font}`;
    ctx.lineWidth = Math.max(1.5, l.fontPx * EDGE) / k;
    const ink = inkOf(colourOf(l.id));
    ctx.strokeStyle = ink.edge;
    ctx.fillStyle = ink.fill;
    for (const g of l.glyphs) {
      ctx.save();
      if (covers.length > 0) ctx.globalAlpha = l.alpha * coverAlpha(g.x, g.y, l.fontPx, covers);
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.scale(k, k);
      ctx.strokeText(g.ch, 0, 0);
      ctx.fillText(g.ch, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
}

/**
 * A ladder size held through a pinch (ADR-1244): the size a name was last drawn at, while the size the zoom asks for is
 * within HOLD_SPAN of it. Each new size made every letter of every name in view anew, in each nation's ink, at each
 * of the ladder's 8 steps an octave; held, the bitmaps already made are scaled, a little soft until the fingers lift,
 * and a pinch makes new ones once an octave at most.
 */
export function heldLadderPx(fontPx: number, had: number | undefined): number {
  const want = ladderPx(fontPx);
  if (had === undefined) return want;
  // Never larger than it was (ADR-1250): the names of a pinch's first frame are carried with the camera at its zoom
  // (ADR-1248), and a pinch from the world in to T1 grew them twenty times, past MAX_PX, to letters of hundreds of px.
  // Made anew at each octave, a few of those filled the atlas, which began again each frame and was sent to the GPU
  // again whole, and a letter too large for it was drawn as text, outlined anew each frame.
  if (want >= had) return had;
  // An octave of the ladder to the hundredth of a px its sizes are written in (13.45 and 26.91: 2.0007).
  return had / want <= HOLD_SPAN * 1.001 ? had : want;
}

/** How far (a ratio) a held size may be scaled: an octave. */
const HOLD_SPAN = 2;

/**
 * The labels drawn as glyph bitmaps; false (nothing drawn) where no bitmap can be made. With `held` (a pinch under way:
 * the ladder size of each nation's name by its id), the sizes are held as `heldLadderPx` says and kept there.
 */
function drawAsSprites(ctx: CanvasRenderingContext2D, labels: readonly PlacedNationLabel[], font: string, colourOf: InkOf, sprites: GlyphSprites, held?: Map<number, number>, covers: readonly NameCover[] = []): boolean {
  const t = ctx.getTransform();
  // Device px a CSS px, to a hundredth: the bitmaps are drawn 1 : 1 at the ladder size.
  const scale = Math.round(Math.hypot(t.a, t.b) * 100) / 100 || 1;
  const view = ctx.canvas ? { w: ctx.canvas.width / scale, h: ctx.canvas.height / scale } : null;
  sprites.frame();
  if (sprites.drawn?.labels !== labels || sprites.drawn.font !== font || sprites.drawn.scale !== scale) sprites.drawn = { labels, font, colourOf, scale };
  // Every glyph got first, then every piece drawn (ADR-1260): a glyph added to a page between pieces drawn from it had the
  // browser send the page to the GPU again for the next piece, once a glyph; got first, once a frame.
  const pieces: { l: PlacedNationLabel; g: PlacedNationLabel['glyphs'][number]; s: Sprite; ks: number; a: number }[] = [];
  const drawPieces = (): void => {
    ctx.save();
    for (const { l, g, s, ks, a } of pieces) {
      ctx.globalAlpha = l.alpha * a;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      ctx.scale(ks / scale, ks / scale);
      ctx.drawImage(sprites.canvasOf(s), s.x, s.y, s.w, s.h, -s.ox, -s.oy, s.w, s.h);
      ctx.restore();
    }
    ctx.restore();
    pieces.length = 0;
  };
  // A full atlas started again in the frame: what was got from it is drawn before it is wiped, as before.
  sprites.beforeRestart = drawPieces;
  try {
    for (const l of labels) {
    if (l.alpha <= 0) continue;
    const size = held ? heldLadderPx(l.fontPx, held.get(l.id)) : ladderPx(l.fontPx);
    held?.set(l.id, size);
    const k = l.fontPx / size;
    const ink = inkOf(colourOf(l.id));
    // A letter wholly off the canvas is not drawn (ADR-1250): in a pinch in, most of a name grown past the view's edges.
    const reach = l.fontPx * 1.5;
    for (const g of l.glyphs) {
      if (view && (g.x < -reach || g.y < -reach || g.x > view.w + reach || g.y > view.h + reach)) continue;
      const s = sprites.get(g.ch, size, font, ink, scale);
      if (!s) return false;
      // As large as the label: the bitmap's own size (a stand-in's another than the one asked for) scaled to it.
      pieces.push({ l, g, s, ks: s.size === size ? k : l.fontPx / s.size, a: covers.length > 0 ? coverAlpha(g.x, g.y, l.fontPx, covers) : 1 });
    }
    }
  } finally {
    sprites.beforeRestart = null;
  }
  drawPieces();
  return true;
}
