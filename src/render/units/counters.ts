/**
 * T0 strategic counters (SPEC §8, PLAN 2.2): formations aggregated per nation per cell of a
 * world-aligned grid, one counter each showing Σ strength.
 *
 * Clustering is stable and multi-level: level L uses a grid of 2^L cells, so the grids nest
 * and a level-L+1 cluster is exactly the union of its level-L children. The level follows the
 * zoom so that a grid cell is about CLUSTER_PX on screen, with ±0.15 hysteresis.
 *
 * When the level changes, the finer level's counters animate over SPLIT_MS: from the parent's
 * centroid to their own when splitting, and from their own to the parent's when merging. At
 * the end they are replaced by the target level, already at the same positions. No counter
 * appears or disappears anywhere except under a counter in the same place.
 */
import { tiltDeg } from '../../shared/tilt';
import { UNIT_FONT } from '../labels/fonts';
import { progress, running } from '../timing';
import { Ball2dCache, counterPhases, drawBall2dCached } from './ball2d';
import { HERO_SCALE } from './ballShader';
import { heroIconWidth, paintHeroIcon } from './heroArt';
import { strengthText } from './markers';
import { TOKEN } from './tokenColours';
import { worldToScreen, itemOffsets, type Camera, type MapGeometry } from '../camera';

export interface CounterSource {
  x: number;
  y: number;
  /** The nation, plus `NAVAL` for a fleet (`counterNation`): fleets are counters of their own (PLAN 4.10a). */
  nation: number;
  strength: number;
}

/**
 * Added to a fleet's nation in a counter (PLAN 4.10a): fleets cluster and fold among themselves
 * apart from armies, as another nation's would, and are drawn as a navy's (`counterNation`).
 */
export const NAVAL = 1 << 16;

/** A counter's nation as a source gives it: `nation` + NAVAL for a fleet. */
/** Pictures of counters kept before those out of use are let go (`dropPictures`): some screens' worth. */
const PICTURES_KEPT = 600;
/** The radius of a counter's ball in the ball look, CSS px (before the unit size; PLAN 7.174f). */
export const COUNTER_BALL_R = 8;
/**
 * A counter is drawn this many times the size its box is laid out at in its own px (ROADMAP R93, ADR-1083; the user:
 * "they can be bigger"): a plate of 17.5 px with a number of 12.5 px, where it was 14 and 10. Times the unit size.
 */
export const COUNTER_SCALE = 1.25;
/** The radius of a counter's corners, in its own px (ROADMAP R93). */
export const COUNTER_CORNER = 3;
/**
 * A band of the nation's own colour at a counter's left end, in its own px (ROADMAP R112, ADR-1103): the colour stood
 * under the flag, a px of it seen. Two red flags of 10 px (the Soviet Union's, Communist China's) are one flag; their
 * nations' colours on the map are not.
 */
export const COUNTER_STRIPE = 3;

/** The most a counter's token is turned on the table, degrees either way (ROADMAP R457, ADR-1384). */
export const COUNTER_TILT_DEG = 3;

/**
 * How a counter's token is turned, radians, from its key (its nation and its cell of the grid, ROADMAP R457): between
 * −COUNTER_TILT_DEG and COUNTER_TILT_DEG, the same on every frame for the same counter, as a token laid by hand.
 */
export function counterTilt(key: string): number {
  return (tiltDeg(key, COUNTER_TILT_DEG) * Math.PI) / 180;
}

export function counterNation(nation: number, fleet: boolean): number {
  return fleet ? nation + NAVAL : nation;
}

export interface Cluster {
  nation: number;
  gx: number;
  gy: number;
  /** Centroid in cells. */
  x: number;
  y: number;
  strength: number;
  count: number;
}

export interface DrawnCounter {
  key: string;
  nation: number;
  /** A navy's counter (PLAN 4.10a). */
  naval: boolean;
  /** World position in cells (as drawn, after animation). */
  wx: number;
  wy: number;
  alpha: number;
  /** The strength shown: with everything folded into this counter (PLAN 1.45b). */
  strength: number;
  text: string;
  /** Other nations folded into it (shown as "+n"). */
  others: number;
  /**
   * On its way into a neighbour (PLAN 1.45b): fading out where it stands, so its box lies on
   * or by its neighbour's. A fade starts at full opacity: in its first frame `alpha` is still 1.
   */
  folded: boolean;
  /** Its box on screen, CSS px (the first copy drawn, on a looping map). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** A hero's own counter (PLAN 7.184b3): its formation, the first of those folded into it. */
  hero?: number;
  /** The heroes a hero's counter stands for (ROADMAP R8), in the order a click opens them. */
  heroes?: number[];
}

/** Metres a pixel from which a hero's counter is the others' size (ROADMAP R40d: the whole world in view). */
export const HERO_SMALL_M = 10000;
/** Metres a pixel to which a hero's counter is HERO_SCALE × the others' (PLAN 7.184b3's T0 at 5,000 m/px). */
export const HERO_FULL_M = 5000;
/** The widest a hero's counter is drawn above the others' size, as a share of the screen's width (ROADMAP R42c). */
export const HERO_SCREEN_SHARE = 0.25;

/**
 * A hero counter's size × the others' at `metresPerPx` (ROADMAP R42c; critic run 49, R49-N1: twice below 10,000 m/px
 * and once above, a jump at one step of the wheel): 1 from HERO_SMALL_M, HERO_SCALE to HERO_FULL_M, between them
 * by zoom level (the log of the metres a pixel).
 */
export function heroScaleAt(metresPerPx: number): number {
  const k = Math.log(HERO_SMALL_M / metresPerPx) / Math.log(HERO_SMALL_M / HERO_FULL_M);
  return 1 + (HERO_SCALE - 1) * Math.min(1, Math.max(0, k));
}

/** A hero at T0 (PLAN 7.184b3): its own counter, HERO_SCALE × a nation's, with its name. */
export interface HeroCounter {
  id: number;
  nation: number;
  naval: boolean;
  x: number;
  y: number;
  name: string;
  /** Its vehicle's picture (`HERO_KINDS`, ROADMAP R288c): drawn before its name. None: its name alone. */
  kind?: number;
}

/** A hero counter's picture of its vehicle: its height (a navy's stands over the box's hull), the most it is wide, and its gap to the name. */
const HERO_ICON_H = 10;
const HERO_ICON_NAVAL_H = 8;
const HERO_ICON_MOST = 30;
const HERO_ICON_GAP = 3;
/** The least a picture is wide: narrower, a counter has none. */
const HERO_ICON_LEAST = 12;
/**
 * The width a hero's picture takes of its counter, its gap with it (0 with no picture), where the counter has `room`
 * for it: as large as its height allows, or as wide as the room, or none where that is under HERO_ICON_LEAST (a long
 * name on a phone, ROADMAP R42c: the counter stays within HERO_SCREEN_SHARE of the screen).
 */
export function heroIconSpan(hero: { kind?: number | undefined; naval: boolean }, room = Infinity): number {
  if (hero.kind === undefined || hero.kind < 0) return 0;
  const full = Math.ceil(heroIconWidth(hero.kind, hero.naval ? HERO_ICON_NAVAL_H : HERO_ICON_H, HERO_ICON_MOST)) + HERO_ICON_GAP;
  if (full <= room) return full;
  return room >= HERO_ICON_LEAST + HERO_ICON_GAP ? Math.floor(room) : 0;
}

/** 128 since ROADMAP R109 (ADR-1100, the user's choice; 64 before): a level coarser at every zoom, so that the nations' names are read between the counters. */
export const CLUSTER_PX = 128;
export const HYSTERESIS = 0.15;
export const SPLIT_MS = 250;
export const MAX_LEVEL = 14;

/**
 * The counters of nations at peace at the world's zoom (ROADMAP R108, ADR-1099, the user's choice): whole to
 * QUIET_FROM_M metres a pixel, gone from QUIET_GONE_M, between them by the zoom's level (the log of the metres a
 * pixel). Not the nation played or looked at, which keeps its counters. At the world's zoom Europe at peace was a
 * pile of counters over its nations' names ("1.39M +6"), and a war's own were among them.
 *
 * `widest`: the metres a pixel of the widest view there is. One between the two (R522: Europe alone on a phone, the world on
 * the widest screens) would leave them half seen for good: they are whole at every zoom, or gone at that one, whichever is
 * nearer to what they would be there.
 */
export const QUIET_FROM_M = 8000;
export const QUIET_GONE_M = 12000;
export function quietAlphaAt(metresPerPx: number, widest = Infinity): number {
  const alpha = (m: number, gone: number): number => Math.min(1, Math.max(0, Math.log(gone / m) / Math.log(QUIET_GONE_M / QUIET_FROM_M)));
  return alpha(widest, QUIET_GONE_M) >= 0.5 ? 1 : alpha(metresPerPx, Math.min(QUIET_GONE_M, widest));
}
/** The clustering level for `scale` CSS px per cell, keeping `current` within its hysteresis band. */
export function clusterLevel(scale: number, current: number | null): number {
  const lv = Math.log2(CLUSTER_PX / scale);
  const clamp = (l: number): number => Math.max(0, Math.min(MAX_LEVEL, l));
  if (current === null) return clamp(Math.round(lv));
  if (lv > current + 0.5 + HYSTERESIS || lv < current - 0.5 - HYSTERESIS) return clamp(Math.round(lv));
  return current;
}

export const clusterKey = (nation: number, level: number, gx: number, gy: number): string => `${nation}:${level}:${gx}:${gy}`;

/** Clusters at `level`, keyed by `clusterKey`. */
export function buildClusters(src: readonly CounterSource[], level: number): Map<string, Cluster> {
  const g = 2 ** level;
  const out = new Map<string, Cluster>();
  for (const f of src) {
    const gx = Math.floor(f.x / g);
    const gy = Math.floor(f.y / g);
    const k = clusterKey(f.nation, level, gx, gy);
    let c = out.get(k);
    if (!c) out.set(k, (c = { nation: f.nation, gx, gy, x: 0, y: 0, strength: 0, count: 0 }));
    c.x += f.x;
    c.y += f.y;
    c.strength += f.strength;
    c.count++;
  }
  for (const c of out.values()) {
    c.x /= c.count;
    c.y /= c.count;
  }
  return out;
}

const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** A counter for the declutter pass: where it is in px (cells × scale: the camera's place does not matter) and what it holds. */
export interface FoldItem {
  key: string;
  nation: number;
  x: number;
  y: number;
  strength: number;
}

/** A counter after the declutter pass. */
export interface Fold {
  /** The counter this one is folded into; null = it is shown. */
  into: string | null;
  /** Shown counters: the strength with everything folded in, and how many other nations that is. */
  total: number;
  others: number;
  /** The counter of its own nation that stands for it (itself, unless it folded into one in the first pass). */
  lead: string;
  /** What it holds of its own nation, when it is its own lead: itself and those it stands for. */
  own: number;
}

export const FOLD_MS = 250;
/** Shown boxes keep this many px between them. */
export const FOLD_GAP_PX = 2;
/** A folded counter comes out again only once it clears its neighbour by this much more (no flicker at the edge). */
export const FOLD_HOLD_PX = 6;
/** The frame of a step of the zoom folds at most this many times more, each time with the hold of the fold before. */
const STEP_ROUNDS = 4;
/** Px between a counter's strength and its "+n". */
const BADGE_GAP = 4;
/** A counter with a new key within this many px of one of its nation takes over that one's fold state. */
const INHERIT_PX = 6;

/**
 * Screen-space declutter (PLAN 1.45b): no two counter boxes overlap. A counter whose box would
 * touch a stronger one's is folded into it (the nearest, when several): the stronger counter
 * shows the sum and how many other nations it took in. Nothing is dropped, so the shown counters
 * still add up to every formation's strength. A box grows with its text, so each pass repeats
 * until no box touches another.
 *
 * Two passes. First a nation's own counters fold into each other, strongest first. Then the
 * counters left fold across nations, in the order of what they now hold. So the children of a
 * cluster, standing on its centroid at the end of a merge animation, count exactly as the
 * cluster that replaces them, and the outcome does not change with the swap.
 *
 * `boxOf(total, others)` is a box's width and height in px. `held(key)` is true for a counter that
 * is folded already: it stays so until it clears its neighbour by FOLD_HOLD_PX.
 */
export function foldOverlaps(items: readonly FoldItem[], boxOf: (total: number, others: number) => [number, number], held: (key: string) => boolean = () => false): Map<string, Fold> {
  interface Group {
    it: FoldItem;
    total: number;
    nations: Set<number>;
    members: string[];
    w: number;
    h: number;
  }
  const size = (g: Group): Group => {
    [g.w, g.h] = boxOf(g.total, g.nations.size - 1);
    return g;
  };
  /** Greedy passes over `groups` in their order, until no box touches another it may fold into. */
  const settle = (groups: Group[], sameNationOnly: boolean): Group[] => {
    let free = groups;
    for (let merged = true; merged; ) {
      merged = false;
      const placed: Group[] = [];
      for (const g of free) {
        const pad = FOLD_GAP_PX + (held(g.it.key) ? FOLD_HOLD_PX : 0);
        let hit: Group | null = null;
        let nearest = Infinity;
        for (const p of placed) {
          if (sameNationOnly && p.it.nation !== g.it.nation) continue;
          const dx = Math.abs(p.it.x - g.it.x);
          const dy = Math.abs(p.it.y - g.it.y);
          if (dx >= (p.w + g.w) / 2 + pad || dy >= (p.h + g.h) / 2 + pad) continue;
          if (dx * dx + dy * dy < nearest) {
            nearest = dx * dx + dy * dy;
            hit = p;
          }
        }
        if (!hit) {
          placed.push(g);
          continue;
        }
        hit.total += g.total;
        for (const n of g.nations) hit.nations.add(n);
        hit.members.push(g.it.key, ...g.members);
        size(hit);
        merged = true;
      }
      free = placed;
    }
    return free;
  };
  const byKey = (a: Group, b: Group): number => (a.it.key < b.it.key ? -1 : 1);
  const own = items.map((it) => size({ it, total: it.strength, nations: new Set([it.nation]), members: [], w: 0, h: 0 })).sort((a, b) => b.total - a.total || byKey(a, b));
  const nations = settle(own, true).sort((a, b) => b.total - a.total || byKey(a, b));
  const lead = new Map<string, { lead: string; own: number }>();
  for (const g of nations) {
    lead.set(g.it.key, { lead: g.it.key, own: g.total });
    for (const k of g.members) lead.set(k, { lead: g.it.key, own: 0 });
  }
  const out = new Map<string, Fold>();
  for (const g of settle(nations, false)) {
    out.set(g.it.key, { into: null, total: g.total, others: g.nations.size - 1, ...lead.get(g.it.key)! });
    for (const k of g.members) out.set(k, { into: g.it.key, total: 0, others: 0, ...lead.get(k)! });
  }
  return out;
}

/** In a pinch, a counter new to the map folds into a counter shown this close, px (`heldFolds`). */
const HELD_FOLD_PX = 64;

/**
 * The folds of the last frame kept for `items` (fingers pinching, ADR-1247, ADR-1248): each counter folded into the
 * counter it was folded into, and each shown one shown, with the totals of the strengths now. A counter new since (a
 * formation that crossed into another cluster's cell) takes the place of `heir(key)`, the counter of its nation it
 * stands on, or else folds into the nearest counter shown within HELD_FOLD_PX, or else is shown; the counters folded into one that has gone fold into the first of them, which is shown.
 * Null only with no last frame.
 */
export function heldFolds(items: readonly FoldItem[], last: ReadonlyMap<string, Fold>, heir: (key: string) => string | null = () => null): Map<string, Fold> | null {
  if (last.size === 0) return null;
  const by = new Map(items.map((it) => [it.key, it]));
  const into = new Map<string, string | null>();
  const lead = new Map<string, string>();
  const lost: FoldItem[] = [];
  for (const it of items) {
    let f = last.get(it.key);
    if (!f) {
      const h = heir(it.key);
      f = h !== null ? last.get(h) : undefined;
      if (!f || h === null) {
        lost.push(it);
        lead.set(it.key, it.key);
        continue;
      }
      // In its heir's place: folded where it was folded, or into it where it is still here and was shown.
      into.set(it.key, f.into ?? (by.has(h) ? h : null));
      lead.set(it.key, f.lead === h ? (by.has(h) ? h : it.key) : f.lead);
      continue;
    }
    into.set(it.key, f.into);
    lead.set(it.key, f.lead);
  }
  // A counter with no heir folds into the nearest counter shown within HELD_FOLD_PX, or else is shown.
  for (const it of lost) {
    let best: string | null = null;
    let d2 = HELD_FOLD_PX * HELD_FOLD_PX;
    for (const o of items) {
      if (o === it || !last.has(o.key) || into.get(o.key) !== null) continue;
      const d = (o.x - it.x) ** 2 + (o.y - it.y) ** 2;
      if (d < d2) {
        d2 = d;
        best = o.key;
      }
    }
    into.set(it.key, best);
  }
  // A head gone: those folded into it fold into the first of them.
  const successor = new Map<string, string>();
  for (const it of items) {
    const t = into.get(it.key)!;
    if (t === null || t === it.key) {
      into.set(it.key, null);
      continue;
    }
    if (by.has(t) && into.get(t) === null) continue;
    const next = successor.get(t);
    if (next === undefined) {
      successor.set(t, it.key);
      into.set(it.key, null);
    } else into.set(it.key, next);
  }
  for (const it of items) {
    const l = lead.get(it.key)!;
    if (!by.has(l) || by.get(l)!.nation !== it.nation) lead.set(it.key, it.key);
  }
  const total = new Map<string, number>();
  const nations = new Map<string, Set<number>>();
  const own = new Map<string, number>();
  for (const it of items) {
    const head = into.get(it.key) ?? it.key;
    total.set(head, (total.get(head) ?? 0) + it.strength);
    if (!nations.has(head)) nations.set(head, new Set());
    nations.get(head)!.add(it.nation);
    const l = lead.get(it.key)!;
    own.set(l, (own.get(l) ?? 0) + it.strength);
  }
  const out = new Map<string, Fold>();
  for (const it of items) {
    const t = into.get(it.key)!;
    const l = lead.get(it.key)!;
    out.set(it.key, { into: t, total: t === null ? total.get(it.key)! : 0, others: t === null ? nations.get(it.key)!.size - 1 : 0, lead: l, own: l === it.key ? own.get(it.key)! : 0 });
  }
  return out;
}

export class CounterLayer {
  level: number | null = null;
  private trans: { from: number; to: number; start: number } | null = null;
  /**
   * Per counter, its place in the declutter (PLAN 1.45b): folded into a neighbour or shown, since
   * `since`. A change is a fade in place over FOLD_MS: at rest a counter is shown in full or not
   * at all.
   */
  private folds = new Map<string, { folded: boolean; since: number }>();
  /** The counters of the last frame, in cells, with their fold state and the opacity it gave. */
  private last: { key: string; nation: number; x: number; y: number; state: { folded: boolean; since: number }; alpha: number }[] = [];
  /**
   * The hold of the declutter (PLAN 1.45b): the counters that were folded in the last frame, with
   * the layer at rest. Such a counter comes out only once it clears its neighbour by
   * FOLD_HOLD_PX more, so one at the edge does not flicker while the armies move.
   *
   * It is a memory of the layer at rest (PLAN 2.7l, ADR-75). A split or merge in flight is
   * folded without it and leaves none: its counters land free and are folded there by where
   * they stand, as in a view opened at that zoom. Kept through the flight, the hold recorded
   * which counters had touched which on the way, and that depends on the frames drawn: the same
   * step of the camera ended with other counters shown when its frames were further apart.
   *
   * And of one zoom (PLAN 3.5i, ADR-158): the first frame at another zoom is folded without it.
   * The hold is there for armies that move, and a step of the zoom moves none. Kept through a
   * step inside a level's band, it held counters that had room at the new zoom, and a counter
   * that came out could take a shown neighbour with it: fewer counters after a zoom in, and
   * not those of a view opened there.
   */
  /** The ball look's chips, drawn once each (PLAN 7.181). */
  private readonly ballCache = new Ball2dCache(counterPhases);

  /** The balls drawn into canvases of their own so far (the timings on screen, ADR-1256). */
  get ballsMade(): number {
    return this.ballCache.made;
  }
  /**
   * The counters as pictures, each drawn once at its device scale and copied. The heroes' first (PLAN 7.184b3): painted
   * anew each frame, the 14 boxes at twice the size cost bench G's T0 5 % of its frames (ADR-789). All of them since
   * they are turned (ROADMAP R498): letters and round corners at an angle, painted anew, cost a large desk 15 of 60
   * frames a second at 3,000 m/px. `frame`: the last that drew it.
   */
  private readonly pictures = new Map<string, { flag: CanvasImageSource | null; canvas: HTMLCanvasElement; frame: number }>();
  private frame = 0;
  /** How many pictures were made (tests). */
  picturesMade = 0;
  private hold = new Set<string>();
  /** The last frame's folds (kept through a pinch: `heldFolds`, ADR-1247). */
  private lastFolds = new Map<string, Fold>();
  /** The zoom (px per cell) of the frame that left `hold`. */
  private holdScale: number | null = null;
  /**
   * Whether a step of the zoom is folded at once to where the frames after it would take it (STEP_ROUNDS). Off while
   * fingers pinch (ADR-1244): each frame of a pinch is a step, and up to five folds of every formation on the map a
   * frame were the pinch's cost on a phone; the frames after it settle the fold as they come.
   */
  settleSteps = true;
  /**
   * While fingers pinch (ADR-1245): a change of the clustering level waits for them to lift and is animated then, one
   * split or merge. The level is kept, however far the pinch goes in or out (ADR-1246, ADR-1248), and so are the folds
   * of the last frame (`heldFolds`, ADR-1247).
   */
  holdLevel = false;
  /** When the latest fold or unfold began. */
  private foldStart = -Infinity;
  /** Counters drawn last frame (tests). */
  drawn: DrawnCounter[] = [];
  /** Every box drawn last frame, CSS px: one per copy of a counter on a looping map (capital flags keep clear of them). */
  /** `alpha`: the opacity drawn; `own`: the counter's own part of it, without the layer's (a fold or a split in flight). */
  boxes: { x: number; y: number; w: number; h: number; alpha: number; own: number }[] = [];

  /** Every counter of the last frame, in cells, shown or folded into a neighbour (tests): the clusters of the level. */
  get laidOut(): readonly { key: string; x: number; y: number; folded: boolean }[] {
    return this.last.map((o) => ({ key: o.key, x: o.x, y: o.y, folded: o.state.folded }));
  }

  /** True while a split/merge or a fold animation runs (the view keeps redrawing). */
  animating(now: number): boolean {
    return (this.trans !== null && running(now, this.trans.start, SPLIT_MS)) || running(now, this.foldStart, FOLD_MS);
  }

  /**
   * The hero counters' groups of the last frame, each by its lead and its members, kept while fingers pinch (`holdLevel`,
   * ADR-1260): a pinch moved the heroes' places together and apart, and each frame grouped them anew, their counters
   * folding in and out under the fingers.
   */
  private heroGroups: { lead: number; members: number[] }[] = [];

  /**
   * Declutters `items` (already laid out, in cells) at `scale` px per cell and returns what to
   * draw at `now`: the shown counters with their totals, and those still fading out into a
   * neighbour or back in. `boxOf` as in `foldOverlaps`. `flying`: the items are those of a split
   * or merge on their way (no hold: see `hold`).
   */
  fold(
    items: readonly { key: string; c: Cluster; x: number; y: number }[],
    scale: number,
    now: number,
    boxOf: (total: number, others: number) => [number, number],
    flying = false,
    /** On a looping map, its width and the camera's x: each counter is folded at its copy nearest the camera (PLAN 7.4f43). */
    wrap?: { w: number; cx: number },
  ): { key: string; nation: number; x: number; y: number; alpha: number; strength: number; others: number; folded: boolean }[] {
    const stepped = !flying && scale !== this.holdScale;
    if (flying || stepped) this.hold.clear();
    const near = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => Math.abs(a.x - b.x) * scale <= INHERIT_PX && Math.abs(a.y - b.y) * scale <= INHERIT_PX;
    // At the end of a split or merge a cluster and its children swap in the same place, under
    // new keys. A counter with a new key takes over the state of the counter of its nation that
    // stood there, the most visible one: a fade goes on through the swap.
    const at = new Map(items.map((it) => [it.key, it]));
    const fresh = new Set<string>();
    const heirs = new Map<string, string>();
    for (const it of items) {
      if (this.folds.has(it.key)) continue;
      fresh.add(it.key);
      let heir: (typeof this.last)[number] | null = null;
      for (const o of this.last) if (o.nation === it.c.nation && near(o, it) && (!heir || o.alpha > heir.alpha)) heir = o;
      if (!heir) continue;
      heirs.set(it.key, heir.key);
      this.folds.set(it.key, { ...heir.state });
      if (this.hold.has(heir.key)) this.hold.add(it.key);
    }
    for (const key of this.folds.keys()) if (!at.has(key)) this.folds.delete(key);
    // At the copy nearest the camera (PLAN 7.4f43): two counters either side of the seam stand side
    // by side on the screen and a map's width apart in its cells; they were never folded.
    const near0 = (x: number): number => (wrap ? x + wrap.w * Math.round((wrap.cx - x) / wrap.w) : x);
    const boxes = items.map((it) => ({ key: it.key, nation: it.c.nation, x: near0(it.x) * scale, y: it.y * scale, strength: it.c.strength }));
    // While fingers pinch (ADR-1247) the counters keep the folds of the last frame: none comes out of its neighbour, or
    // goes into one, under the fingers; the frames after the lift fold at the zoom where they lifted.
    const kept = this.holdLevel && !flying ? heldFolds(boxes, this.lastFolds, (key) => heirs.get(key) ?? null) : null;
    let result = kept ?? foldOverlaps(boxes, boxOf, (key) => this.hold.has(key));
    // The frame of a step of the zoom is folded as the frames after it would be, one by one, each
    // with the hold of the one before, until the fold stands: every counter that turns, turns now.
    for (let round = 0; !kept && stepped && this.settleSteps && round < STEP_ROUNDS; round++) {
      const before = result;
      result = foldOverlaps(boxes, boxOf, (key) => before.get(key)!.into !== null);
      if (boxes.every((b) => result.get(b.key)!.into === before.get(b.key)!.into)) break;
    }
    const hold = new Set<string>();
    const out: { key: string; nation: number; x: number; y: number; alpha: number; strength: number; others: number; folded: boolean }[] = [];
    const seen: typeof this.last = [];
    let latest = -Infinity;
    for (const it of items) {
      const f = result.get(it.key)!;
      const folded = f.into !== null;
      const lead = f.lead !== it.key ? at.get(f.lead) : undefined;
      let st = this.folds.get(it.key);
      if (!st || (fresh.has(it.key) && lead !== undefined && near(lead, it))) {
        // A counter new to the map takes its place at once. So does a new one standing on the
        // counter of its nation that stands for them both (the children of a cluster, on its
        // centroid when a split begins): it is inside that one from the start.
        st = { folded, since: -Infinity };
      } else if (st.folded !== folded) {
        // A turn in mid-fade goes on from the opacity reached.
        st = { folded, since: now - (1 - progress(now, st.since, FOLD_MS)) * FOLD_MS };
      }
      this.folds.set(it.key, st);
      if (st.since <= now && st.since > latest) latest = st.since;
      const p = ease(progress(now, st.since, FOLD_MS));
      const alpha = st.folded ? 1 - p : p;
      if (folded && !flying) hold.add(it.key);
      seen.push({ key: it.key, nation: it.c.nation, x: it.x, y: it.y, state: st, alpha });
      if (alpha <= 0) continue; // folded: its strength is in its neighbour's number
      // A shown counter shows all it holds; one fading out, what it holds of its own nation.
      out.push({ key: it.key, nation: it.c.nation, x: it.x, y: it.y, alpha, strength: !folded ? f.total : f.lead === it.key ? f.own : it.c.strength, others: folded ? 0 : f.others, folded });
    }
    this.last = seen;
    this.lastFolds = result;
    this.hold = hold;
    // Folds kept through a pinch are no memory of this zoom: the frame after the lift folds as a step to it.
    this.holdScale = kept ? null : scale;
    this.foldStart = latest;
    return out;
  }

  /**
   * What `draw` draws at `now`: the counters laid out and decluttered. Nothing when the layer
   * is not visible or the map has no formation.
   */
  declutter(
    src: readonly CounterSource[],
    scale: number,
    now: number,
    visible: boolean,
    boxOf: (total: number, others: number) => [number, number],
    wrap?: { w: number; cx: number },
  ): ReturnType<CounterLayer['fold']> {
    const items = this.layout(src, scale, now, visible);
    if (items.length === 0) {
      // Nothing on the map: the next counters take their places at once.
      this.folds.clear();
      this.last = [];
      this.lastFolds = new Map();
      this.hold.clear();
      return [];
    }
    return this.fold(items, scale, now, boxOf, this.trans !== null, wrap);
  }

  /** The counters to show at `now`: positions in cells, after any animation. */
  layout(src: readonly CounterSource[], scale: number, now: number, visible: boolean): { key: string; c: Cluster; x: number; y: number }[] {
    if (this.trans && progress(now, this.trans.start, SPLIT_MS) >= 1) {
      this.level = this.trans.to;
      this.trans = null;
    }
    // The level wanted, judged against the level held now. (Judged against the level a finished
    // change has just left, a zoom inside the bands of both sent it back, and back again: PLAN 2.7f.)
    const target = clusterLevel(scale, this.level);
    if (!visible || this.level === null) {
      // Invisible: follow the zoom without animating.
      this.level = target;
      this.trans = null;
      if (!visible) return [];
    }
    // Held, the level stays whole either way until the lift (ADR-1246, ADR-1248): a zoom in shows fewer counters
    // further apart, a zoom out the same counters closer together.
    if (!this.trans && target !== this.level && !this.holdLevel) this.trans = { from: this.level!, to: target, start: now };
    if (!this.trans) {
      return [...buildClusters(src, this.level!).entries()].map(([key, c]) => ({ key, c, x: c.x, y: c.y }));
    }
    const { from, to, start } = this.trans;
    const fine = Math.min(from, to);
    const coarse = Math.max(from, to);
    const d = coarse - fine;
    const p = ease(progress(now, start, SPLIT_MS));
    const s = to < from ? 1 - p : p; // 1 = at the parent's centroid
    const parents = buildClusters(src, coarse);
    return [...buildClusters(src, fine).entries()].map(([key, c]) => {
      const par = parents.get(clusterKey(c.nation, coarse, Math.floor(c.gx / 2 ** d), Math.floor(c.gy / 2 ** d)))!;
      return { key, c, x: c.x + (par.x - c.x) * s, y: c.y + (par.y - c.y) * s };
    });
  }

  draw(
    ctx: CanvasRenderingContext2D,
    src: readonly CounterSource[],
    cam: Camera,
    geo: MapGeometry,
    vw: number,
    vh: number,
    alpha: number,
    now: number,
    colorOf: (nation: number) => string,
    flagOf: (nation: number) => CanvasImageSource | null,
    /** Unit-size setting (PLAN 1.39a): scales each counter about its position. */
    size = 1,
    /** The ball look (PLAN 7.174f): the flag chip a countryball. */
    balls = false,
    /** The heroes (PLAN 7.184b3), not in `src`: each its own counter on its place, above the others. */
    heroes: readonly HeroCounter[] = [],
    /** A hero counter's size × the others' (`heroScaleAt`: 1 at the world's zoom, ROADMAP R40d, R42c); within HERO_SCREEN_SHARE of `vw`. */
    heroScale = HERO_SCALE,
  ): void {
    this.drawn = [];
    this.boxes = [];
    this.frame++;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.font = `700 10px ${UNIT_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const widths = new Map<string, number>();
    const widthOf = (text: string): number => {
      let w = widths.get(text);
      if (w === undefined) widths.set(text, (w = Math.ceil(ctx.measureText(text).width)));
      return w;
    };
    const h = 14;
    // Flag chip, the strength, and "+n" for the other nations folded in.
    const boxWidth = (strength: number, others: number): number => widthOf(strengthText(strength)) + 18 + COUNTER_STRIPE + (others > 0 ? widthOf(`+${others}`) + BADGE_GAP : 0);
    const shown = this.declutter(src, cam.scale, now, alpha > 0.01, (total, others) => [boxWidth(total, others) * size, h * size], geo.wrapX ? { w: geo.w, cx: cam.cx } : undefined);
    const offs = itemOffsets(cam, geo, vw);
    // Small first, so the big stacks stay on top.
    shown.sort((a, b) => a.strength - b.strength || (a.key < b.key ? -1 : 1));
    for (const it of shown) {
      const a = alpha * it.alpha;
      if (a <= 0.01) continue;
      const naval = it.nation >= NAVAL;
      const nation = naval ? it.nation - NAVAL : it.nation;
      const text = strengthText(it.strength);
      const w = boxWidth(it.strength, it.others);
      let box: [number, number] | null = null;
      for (const off of offs) {
        const [sx, sy] = worldToScreen(cam, it.x + off, it.y, vw, vh);
        const x = Math.round(sx - w / 2);
        const y = Math.round(sy - h / 2);
        if (sx - (w / 2) * size > vw || sy - (h / 2) * size > vh || sx + (w / 2) * size < 0 || sy + (h / 2) * size < 0) continue;
        box ??= [sx + (x - sx) * size, sy + (y - sy) * size];
        this.boxes.push({ x: sx + (x - sx) * size, y: sy + (y - sy) * size, w: w * size, h: h * size, alpha: a, own: it.alpha });
        const tilt = counterTilt(it.key);
        const key = `${it.key}|${it.nation}|${text}|${it.others}|${colorOf(nation)}|${balls ? 1 : 0}`;
        // The turn lifts an end of the widest box by some 3 px, over the shadow's 1.5.
        if (!this.fromPicture(ctx, key, flagOf(nation), sx + (x - sx) * size, sy + (y - sy) * size, w, h, size, a, 5, (g) => this.paint(g, 0, 0, 0, 0, w, h, 1, 1, naval, nation, text, it.others, widthOf, colorOf, flagOf, balls, undefined, tilt)))
          this.paint(ctx, sx, sy, x, y, w, h, size, a, naval, nation, text, it.others, widthOf, colorOf, flagOf, balls, undefined, tilt);
      }
      if (box) this.drawn.push({ key: it.key, nation, naval, wx: it.x, wy: it.y, alpha: a, strength: it.strength, text, others: it.others, folded: it.folded, x: box[0], y: box[1], w: w * size, h: h * size });
    }
    // The heroes (PLAN 7.184b3): each its own counter on its place, HERO_SCALE × the size, its name for its strength;
    // never folded into its nation's, and above them. On its place whatever is there (ADR-1261, the user's choice:
    // "Keep heroes on their units"): it stepped a height down or up clear of another hero's (ROADMAP R8, R14, R152),
    // beside a panel over it (R34e) and inside the screen's edge, and so moved as the map did. One whose box would be
    // over the hero counter of its nation drawn before is folded into it ("Char 2C +2", opening its heroes in turn: a
    // fold is no move); over another nation's, drawn over it, and a click on both opens one and then the other (`idsAt`).
    // No larger than the others where its box would be over HERO_SCREEN_SHARE of the screen's width (ROADMAP R42c;
    // critic run 49, R49-N1: "P.100 Ercole" 148 px, 38 % of a phone's): the widest name's.
    // Its vehicle's picture (ROADMAP R288c) in what room the name leaves of that share at the others' size.
    const heroWidth = (hero: HeroCounter, name: string): number => {
      const bare = widthOf(name) + 18 + COUNTER_STRIPE;
      return bare + heroIconSpan(hero, (HERO_SCREEN_SHARE * vw) / size - bare);
    };
    const widest = heroes.reduce((m, hero) => Math.max(m, heroWidth(hero, hero.name)), 0);
    const room = widest > 0 ? (HERO_SCREEN_SHARE * vw) / (widest * size) : heroScale;
    const hs = size * Math.max(1, Math.min(heroScale, room));
    if (alpha > 0.01) {
      const groups: { lead: HeroCounter; members: number[]; box: [number, number, number, number] }[] = [];
      const over = (a: [number, number, number, number], b: [number, number, number, number]): boolean => !(b[0] >= a[0] + a[2] || b[0] + b[2] <= a[0] || b[1] >= a[1] + a[3] || b[1] + b[3] <= a[1]);
      const boxOf = (hero: HeroCounter): [number, number, number, number] => {
        const w = heroWidth(hero, hero.name);
        const [sx, sy] = worldToScreen(cam, hero.x, hero.y, vw, vh);
        return [sx - (w / 2) * hs, sy - (h / 2) * hs, w * hs, h * hs];
      };
      // Fingers pinching (ADR-1260): the groups of the last frame, of the heroes still here; a hero new to them is placed as any.
      const grouped = new Set<number>();
      if (this.holdLevel) {
        const byId = new Map(heroes.map((hero) => [hero.id, hero]));
        for (const g of this.heroGroups) {
          const lead = byId.get(g.lead);
          if (!lead || grouped.has(lead.id)) continue;
          const members = g.members.filter((id) => byId.has(id) && !grouped.has(id));
          for (const id of members) grouped.add(id);
          groups.push({ lead, members, box: boxOf(lead) });
        }
      }
      for (const hero of heroes) {
        if (grouped.has(hero.id)) continue;
        const box = boxOf(hero);
        const host = groups.find((g) => g.lead.nation === hero.nation && over(g.box, box));
        if (host) host.members.push(hero.id);
        else groups.push({ lead: hero, members: [hero.id], box });
      }
      this.heroGroups = groups.map((g) => ({ lead: g.lead.id, members: g.members }));
      for (const g of groups) {
        const name = g.members.length > 1 ? `${g.lead.name} +${g.members.length - 1}` : g.lead.name;
        const w = heroWidth(g.lead, name);
        let box: [number, number] | null = null;
        for (const off of offs) {
          const [sx, sy] = worldToScreen(cam, g.lead.x + off, g.lead.y, vw, vh);
          if (sx - (w / 2) * hs > vw || sy - (h / 2) * hs > vh || sx + (w / 2) * hs < 0 || sy + (h / 2) * hs < 0) continue;
          // The box is rounded before it is scaled, about its place.
          const x = Math.round(sx - w / 2);
          const y = Math.round(sy - h / 2);
          const [bx, by] = [sx + (x - sx) * hs, sy + (y - sy) * hs];
          box ??= [bx, by];
          this.boxes.push({ x: bx, y: by, w: w * hs, h: h * hs, alpha, own: 1 });
          this.paintHero(ctx, bx, by, w, h, hs, alpha, { ...g.lead, name }, widthOf, colorOf, flagOf, balls);
        }
        if (box) this.drawn.push({ key: `hero:${g.lead.id}`, nation: g.lead.nation, naval: g.lead.naval, wx: g.lead.x, wy: g.lead.y, alpha, strength: 0, text: name, others: g.members.length - 1, folded: false, x: box[0], y: box[1], w: w * hs, h: h * hs, hero: g.lead.id, heroes: g.members });
      }
    } else {
      // No counters drawn: the next grouped anew.
      this.heroGroups = [];
    }
    this.dropPictures();
    ctx.restore();
  }

  /** A hero's counter, its box's corner at (bx, by) CSS px and `size`, from its picture (`pictures`). */
  private paintHero(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    w: number,
    h: number,
    size: number,
    alpha: number,
    hero: HeroCounter,
    widthOf: (text: string) => number,
    colorOf: (nation: number) => string,
    flagOf: (nation: number) => CanvasImageSource | null,
    balls: boolean,
  ): void {
    const key = `${hero.id}|${hero.kind ?? -1}|${hero.name}|${hero.naval ? 1 : 0}|${colorOf(hero.nation)}|${balls ? 1 : 0}`;
    if (this.fromPicture(ctx, key, flagOf(hero.nation), bx, by, w, h, size, alpha, 3, (g) => this.paint(g, 0, 0, 0, 0, w, h, 1, 1, hero.naval, hero.nation, hero.name, 0, widthOf, colorOf, flagOf, balls, hero.kind))) return;
    this.paint(ctx, bx, by, bx, by, w, h, size, alpha, hero.naval, hero.nation, hero.name, 0, widthOf, colorOf, flagOf, balls, hero.kind);
  }

  /**
   * A counter copied from its picture, its box's corner at (bx, by) CSS px and `size`; `paint` makes the picture when there is
   * none of `key`, at the corner (0, 0), with `pad` px about the box for what overhangs it. False where no picture can
   * stand for it (no page, or a canvas turned or stretched): the caller paints it.
   */
  private fromPicture(ctx: CanvasRenderingContext2D, key: string, flag: CanvasImageSource | null, bx: number, by: number, w: number, h: number, size: number, alpha: number, pad: number, paint: (g: CanvasRenderingContext2D) => void): boolean {
    if (typeof document === 'undefined') return false;
    const m = ctx.getTransform();
    if (m.b !== 0 || m.c !== 0 || m.a <= 0 || m.a !== m.d) return false;
    const k = m.a * size;
    const id = `${key}|${k}`;
    let pic = this.pictures.get(id);
    if (!pic || pic.flag !== flag) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil((w + 2 * pad) * k);
      canvas.height = Math.ceil((h + 2 * pad) * k);
      const g = canvas.getContext('2d')!;
      g.setTransform(k, 0, 0, k, pad * k, pad * k);
      g.imageSmoothingEnabled = false;
      g.font = ctx.font;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      paint(g);
      this.pictures.set(id, (pic = { flag, canvas, frame: 0 }));
      this.picturesMade++;
    }
    pic.frame = this.frame;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(pic.canvas, Math.round(m.a * bx + m.e - pad * k), Math.round(m.d * by + m.f - pad * k));
    ctx.restore();
    return true;
  }

  /** The numbers' face has come: what was painted with the fallback goes. */
  fontLoaded(): void {
    this.pictures.clear();
  }

  /** Lets go of the pictures no counter of this frame has, once there are many (a strength that changed leaves its old one). */
  private dropPictures(): void {
    if (this.pictures.size <= PICTURES_KEPT) return;
    for (const [id, pic] of this.pictures) if (pic.frame !== this.frame) this.pictures.delete(id);
  }

  /** One counter's box, about (sx, sy) at `size`: its flag chip (or ball), frame, a navy's hull, its text and "+n". */
  private paint(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    x: number,
    y: number,
    w: number,
    h: number,
    size: number,
    a: number,
    naval: boolean,
    nation: number,
    text: string,
    others: number,
    widthOf: (text: string) => number,
    colorOf: (nation: number) => string,
    flagOf: (nation: number) => CanvasImageSource | null,
    balls: boolean,
    /** A hero's vehicle (ROADMAP R288c): its picture before the text. */
    kind?: number,
    /** How the token is turned about its middle, radians (`counterTilt`). */
    tilt = 0,
  ): void {
    // The band of the nation's colour (ROADMAP R112), and in the ball look, whose ball is over the box's end, its width
    // left between the ball and the number (R472: the number began at the ball's rim, the width spare at the other end).
    const stripe = COUNTER_STRIPE;
    ctx.save();
    ctx.globalAlpha = a;
    if (size !== 1) {
      ctx.translate(sx, sy);
      ctx.scale(size, size);
      ctx.translate(-sx, -sy);
    }
    if (tilt !== 0) {
      // Laid on the table by hand (ROADMAP R457): turned about its middle; its place and its box as they were.
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(tilt);
      ctx.translate(-(x + w / 2), -(y + h / 2));
    }
    // A navy's counter (PLAN 4.10a): a sea-blue card with a hull under its strength.
    // A card with round corners (ROADMAP R93); square where the canvas has no `roundRect`. Its shadow first, a hard one
    // (a blur a counter costs a frame).
    const round = typeof ctx.roundRect === 'function';
    const card = (dx: number, dy: number): void => {
      if (round) {
        ctx.beginPath();
        ctx.roundRect(x + dx, y + dy, w, h, COUNTER_CORNER);
        ctx.fill();
      } else ctx.fillRect(x + dx, y + dy, w, h);
    };
    ctx.fillStyle = TOKEN.shadow;
    card(0.5, 1.5);
    ctx.fillStyle = naval ? TOKEN.navy : TOKEN.army;
    card(0, 0);
    const flag = flagOf(nation);
    if (!balls) {
      ctx.fillStyle = colorOf(nation);
      if (round) {
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, 12 + stripe, h - 2, [COUNTER_CORNER - 1, 0, 0, COUNTER_CORNER - 1]);
        ctx.fill();
      } else ctx.fillRect(x + 1, y + 1, 12 + stripe, h - 2);
      if (flag) ctx.drawImage(flag, x + 2 + stripe, y + 3, 10, 8);
    }
    // In the ball look, the nation's colour a strip along the card's foot (the ball is over the end the band is at).
    if (balls) {
      ctx.fillStyle = colorOf(nation);
      ctx.fillRect(x + 2, y + h - 3, w - 4, 2);
    }
    ctx.strokeStyle = TOKEN.edge;
    ctx.lineWidth = 1;
    if (round) {
      ctx.beginPath();
      ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, COUNTER_CORNER);
      ctx.stroke();
    } else ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    // In the ball look the chip is a countryball over the box's left end (a fleet's hull is the box's own).
    if (balls) drawBall2dCached(ctx, this.ballCache, x + 7, y + h / 2, COUNTER_BALL_R, { flag, tint: colorOf(nation), look: 1, prop: 'none' });
    if (naval) {
      ctx.fillStyle = TOKEN.hull;
      ctx.beginPath();
      ctx.moveTo(x + 14 + stripe, y + h - 4);
      ctx.lineTo(x + w - 2, y + h - 4);
      ctx.lineTo(x + w - 5, y + h - 2);
      ctx.lineTo(x + 16 + stripe, y + h - 2);
      ctx.closePath();
      ctx.fill();
    }
    // A hero's vehicle from the side (ROADMAP R288c), between its flag and its name.
    // What the box is wider by than its text needs is the picture's (`heroIconSpan`).
    const span = kind !== undefined && kind >= 0 ? Math.max(0, w - (widthOf(text) + 18 + COUNTER_STRIPE)) : 0;
    if (span > HERO_ICON_GAP && typeof document !== 'undefined') paintHeroIcon(ctx, kind!, x + 15 + stripe, y + (naval ? 1.5 : 2), span - HERO_ICON_GAP, naval ? HERO_ICON_NAVAL_H : HERO_ICON_H);
    ctx.fillStyle = naval ? TOKEN.navyInk : TOKEN.ink;
    ctx.fillText(text, x + 15 + stripe + span, y + h / 2 + (naval ? -0.5 : 0.5));
    if (others > 0) {
      ctx.fillStyle = TOKEN.others;
      ctx.fillText(`+${others}`, x + 15 + stripe + span + widthOf(text) + BADGE_GAP, y + h / 2 + 0.5);
    }
    ctx.restore();
  }
}
