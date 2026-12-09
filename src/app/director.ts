import { signal } from '@preact/signals';
import { EventKind } from '../shared/events';
import { DIRECTOR_KINDS, type TickerRow } from '../shared/history';

/**
 * The director (ROADMAP R142, goal 1): a switch of the bottom bar, and the camera goes by itself to what happens: a new
 * war (the ticker's place, the capital of the nation it was declared on), a Major Battle, a capital taken, a nuclear
 * strike (the worker's `director` rows). It holds each some seconds and goes on; a strike goes before what waits, the
 * rest in their order. A shot that waits and is in the view when the camera stands is seen there and not flown to.
 * The player's wheel, press on the map or camera key (`CameraController.onTaken`) hands the camera back: the switch
 * goes off. The page's alone: no sim rule.
 * Toward the fights (ROADMAP R339, ADR-1236): of the rows waiting, one with a fight near its place goes first
 * (`nextShot`); a cut to a row aims at the fight nearest its place, the place kept well inside the view (`aimAt`); with
 * no row waiting and no fight in the view once a cut has had its hold, it cuts to the largest fight, with no caption
 * (`fightToShow`).
 */

/** No cut within this of the last (the AT's 4 s, and a margin for the frame's step). */
export const DIRECTOR_GAP_MS = 4500;
/** Held at least this long once the camera stands there. */
export const DIRECTOR_HOLD_MS = 2500;
/** A shot older than this when its turn comes is passed over: old news. */
export const DIRECTOR_STALE_MS = 45_000;
/** The shots that wait, at most (the oldest go first). */
export const DIRECTOR_QUEUE = 60;
/** Inside the view's edges by this many CSS px, the view this many km across at most (twice the ticker's flight): seen. */
export const DIRECTOR_INSET_PX = 40;
export const DIRECTOR_SEEN_KM = 3000;

/**
 * A cut's view (ROADMAP R339): the place's view (1,500 km across), but on a window wider than tall as tall as that, up
 * to this across (inside DIRECTOR_SEEN_KM) and this many m/px (under 2,000, where the markers stay).
 */
export const DIRECTOR_VIEW_MAX_KM = 2800;
export const DIRECTOR_VIEW_MAX_M_PX = 1900;

/** How far a cut to a row moves off its place toward a fight: this share of the view's width and height each way. */
export const DIRECTOR_AIM_SHARE = 0.3;

/** Formations in contact about a place (cells), how many: the view's `fights`, largest first. */
export interface Fight {
  x: number;
  y: number;
  n: number;
}

/** The way from `place` to the nearest fight within twice the reach each way (cells, across a looping map's seam), or null. */
function nearestFight(place: { x: number; y: number }, fights: readonly Fight[], reach: readonly [number, number], wrap: number): [number, number] | null {
  let best: [number, number] | null = null;
  let far = Infinity;
  for (const f of fights) {
    let dx = f.x - place.x;
    if (wrap > 0) dx -= wrap * Math.round(dx / wrap);
    const dy = f.y - place.y;
    if (Math.abs(dx) > 2 * reach[0] || Math.abs(dy) > 2 * reach[1]) continue;
    const d = Math.hypot(dx / reach[0], dy / reach[1]);
    if (d < far) [far, best] = [d, [dx, dy]];
  }
  return best;
}

/**
 * Where a cut to `place` aims (ROADMAP R339): toward the nearest fight within twice the reach, by at most `reach` cells
 * each way (`DIRECTOR_AIM_SHARE` of the view's width and height at a cut), so the place stays inside the view; the
 * place itself with none near. `wrap`: the width of a looping map, 0 for none.
 */
export function aimAt(place: { x: number; y: number }, fights: readonly Fight[], reach: readonly [number, number], wrap = 0): { x: number; y: number } {
  const best = nearestFight(place, fights, reach, wrap);
  if (!best) return { x: place.x, y: place.y };
  const clamp = (v: number, r: number): number => Math.max(-r, Math.min(r, v));
  return { x: place.x + clamp(best[0], reach[0]), y: place.y + clamp(best[1], reach[1]) };
}

/**
 * Which waiting shot goes next (ROADMAP R339): a strike first (it waits at the head); else the first with a fight
 * within twice the reach of its place, so the cut can aim at it; else the first.
 */
export function nextShot(queue: readonly { kind: number; x: number; y: number }[], fights: readonly Fight[], reach: readonly [number, number], wrap = 0): number {
  if (queue.length === 0 || queue[0]!.kind === EventKind.NukeCasualties) return 0;
  const near = nearFight(queue, fights, reach, wrap);
  return near < 0 ? 0 : near;
}

/** The first of `queue` with a fight within twice the reach of its place, or -1. */
function nearFight(queue: readonly { x: number; y: number }[], fights: readonly Fight[], reach: readonly [number, number], wrap: number): number {
  return queue.findIndex((s) => nearestFight(s, fights, reach, wrap) !== null);
}

/** The fight a cut with no row goes to (ROADMAP R339): the largest, unless one is in the view already (then none). */
export function fightToShow(fights: readonly Fight[], inView: (x: number, y: number) => boolean): Fight | null {
  if (fights.some((f) => inView(f.x, f.y))) return null;
  return fights.reduce<Fight | null>((a, f) => (a === null || f.n > a.n ? f : a), null);
}

export interface DirectorShot {
  key: string;
  kind: number;
  x: number;
  y: number;
  /** The page's clock when it came (ms). */
  came: number;
  /** Its row: what the caption says (R279). */
  row: TickerRow;
}

/** A row's key: the same in History's rows and the ticker's (the test's measure). */
export const shotKey = (r: { tick: number; kind: number; a: number; b: number }): string => `${r.tick}:${r.kind}:${r.a}:${r.b}`;

export class Director {
  readonly on = signal(false);
  /** What the camera is on (ROADMAP R279): the row of the shot it was last cut to, or of one that came into its view since; null when off. */
  readonly caption = signal<TickerRow | null>(null);
  private captionAt = Number.NEGATIVE_INFINITY;
  /**
   * Flies the camera to a place (`MapView.showPlace`). `place`: a row's, when the cut aims off it toward a fight (R339):
   * it lands in the view under no panel, or the flight goes nearer it (to it at last).
   */
  go: (x: number, y: number, place?: { x: number; y: number }) => void = () => {};
  /** Whether a place is in the view, `inset` px inside it (`MapView.inView`). */
  inView: (x: number, y: number, inset: number) => boolean = () => false;
  /** Whether the camera is still under way. */
  moving: () => boolean = () => false;
  /** The km across the view. */
  kmAcross: () => number = () => Number.POSITIVE_INFINITY;
  /** The fights of the last snapshot (`MapView.fights`), largest first; none by default. */
  fights: () => readonly Fight[] = () => [];
  /** How far a cut moves off a row's place toward a fight, cells each way (`DIRECTOR_AIM_SHARE` of a cut's view), and the looping map's width. */
  aimReach: () => readonly [number, number] = () => [0, 0];
  wrapWidth = 0;
  private queue: DirectorShot[] = [];
  private lastCut = Number.NEGATIVE_INFINITY;
  private stoodAt = Number.NEGATIVE_INFINITY;
  private wasMoving = false;
  /** Whether the last cut was to a fight with no row (one such between two rows at most). */
  private lastFill = false;
  /** The key of the row the camera flies to, until it stands. */
  private flown: string | null = null;
  /** What it showed, and when it cut (the page's clock): the test's record, the last 2000. */
  readonly seen: { key: string; at: number }[] = [];
  readonly cuts: number[] = [];
  /** Each cut's row key, null for a cut to a fight with no row (R339): the test's record, the last 2000. */
  readonly cutKeys: (string | null)[] = [];

  /** On or off; on, the newest shot of `latest` (the ticker's rows) first. */
  toggle(latest: readonly TickerRow[] = [], now = performance.now()): void {
    this.queue = [];
    this.lastCut = Number.NEGATIVE_INFINITY;
    this.lastFill = false;
    this.flown = null;
    this.on.value = !this.on.value;
    this.caption.value = null;
    this.captionAt = Number.NEGATIVE_INFINITY;
    if (this.on.value) this.add(latest.filter((r) => DIRECTOR_KINDS.has(r.kind)).slice(-1), now);
  }

  /** The player took the camera: off. */
  stop(): void {
    if (!this.on.value) return;
    this.on.value = false;
    this.caption.value = null;
    this.queue = [];
  }

  /** New rows of the worker's (`nationStats.director`). */
  add(rows: readonly TickerRow[], now = performance.now()): void {
    if (!this.on.value) return;
    for (const r of rows) {
      const shot = { key: shotKey(r), kind: r.kind, x: r.x, y: r.y, came: now, row: r };
      if (r.kind === EventKind.NukeCasualties) this.queue.unshift(shot);
      else this.queue.push(shot);
    }
    if (this.queue.length > DIRECTOR_QUEUE) this.queue.splice(0, this.queue.length - DIRECTOR_QUEUE);
  }

  /** Each frame: what stands in the view is seen; the next cut when its time has come. */
  update(now: number): void {
    if (!this.on.value) return;
    const moving = this.moving();
    const stood = this.wasMoving && !moving;
    if (stood) this.stoodAt = now;
    this.wasMoving = moving;
    if (!moving && this.kmAcross() <= DIRECTOR_SEEN_KM) {
      this.queue = this.queue.filter((s) => {
        if (!this.inView(s.x, s.y, DIRECTOR_INSET_PX)) return true;
        this.record(this.seen, { key: s.key, at: now });
        // Seen where the camera stands: said once the caption before has had its time.
        if (now - this.captionAt >= DIRECTOR_HOLD_MS) this.say(s.row, now);
        return false;
      });
    }
    // The row flown to and said, not in the view when the camera stands (under a panel, or aimed toward a fight off
    // it): not seen, and not cut to again (R339).
    if (stood && this.flown !== null) {
      const key = this.flown;
      this.queue = this.queue.filter((s) => s.key !== key);
    }
    if (stood) this.flown = null;
    // Old news passed over, but the row flown to: it goes stale on the way no more (R339).
    this.queue = this.queue.filter((s) => now - s.came <= DIRECTOR_STALE_MS || s.key === this.flown);
    if (moving || now - this.lastCut < DIRECTOR_GAP_MS || now - this.stoodAt < DIRECTOR_HOLD_MS) return;
    const fights = this.fights();
    const reach = this.aimReach();
    // To the largest fight when none is in the view, with nothing to say (R339): when nothing waits, or (once between
    // two rows, which wait a cut's gap the more) when no row that waits has a fight near its place and none is a strike.
    const strike = this.queue[0]?.kind === EventKind.NukeCasualties;
    const fight =
      this.queue.length === 0 || (!this.lastFill && !strike && nearFight(this.queue, fights, reach, this.wrapWidth) < 0)
        ? fightToShow(fights, (x, y) => this.inView(x, y, DIRECTOR_INSET_PX))
        : null;
    if (fight || this.queue.length === 0) {
      if (!fight) return;
      this.lastFill = true;
      this.lastCut = now;
      this.record(this.cuts, now);
      this.record(this.cutKeys, null);
      this.caption.value = null;
      this.captionAt = Number.NEGATIVE_INFINITY;
      this.wasMoving = true;
      this.go(fight.x, fight.y);
      return;
    }
    const next = this.queue.splice(nextShot(this.queue, fights, reach, this.wrapWidth), 1)[0]!;
    this.lastFill = false;
    this.lastCut = now;
    this.record(this.cuts, now);
    this.record(this.cutKeys, next.key);
    this.say(next.row, now);
    this.wasMoving = true;
    // Toward the fight nearest its place, the place kept in the view (R339).
    const aim = aimAt(next, fights, reach, this.wrapWidth);
    this.go(aim.x, aim.y, { x: next.x, y: next.y });
    // The shot flown to is seen when the camera stands (it is then in the view): it waits as the others do.
    this.queue.unshift(next);
    this.flown = next.key;
  }

  private say(row: TickerRow, now: number): void {
    this.caption.value = row;
    this.captionAt = now;
  }

  private record<T>(list: T[], v: T): void {
    list.push(v);
    if (list.length > 2000) list.shift();
  }
}
