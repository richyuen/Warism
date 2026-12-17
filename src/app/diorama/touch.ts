/**
 * A finger's hand on the field, the same on land and at sea (ADR-1319): how far a tap may wobble, and what two
 * fingers do to the camera. The modes a finger needs where a mouse has buttons (Select, Line) are each page's own.
 */

/** A finger's press that moves fewer pixels than this is a tap: a thumb rolls as it lifts. */
export const TAP_SLOP = 14;
/** Two fingers turn the view once they have gone round each other by this much, so that a pinch does not. */
export const TURN_FROM = (10 * Math.PI) / 180;
/** Nearer together than this many pixels, their bearing to each other says nothing. */
const NEAR = 24;

export interface Spot {
  x: number;
  y: number;
}

/** Two fingers on the field: each move of one of them, the other where it is. */
export class TwoFingers {
  private gone = 0;
  private turning = false;

  /** A finger came or went: the next turn begins again. */
  reset(): void {
    this.gone = 0;
    this.turning = false;
  }

  /**
   * One finger goes from `was` to `now`, the other at `other`: `zoom`, the factor of the camera's distance, and
   * `turn`, radians to add to its bearing, by which the ground goes round with the fingers.
   */
  move(other: Spot, was: Spot, now: Spot): { zoom: number; turn: number } {
    const before = Math.hypot(was.x - other.x, was.y - other.y);
    const after = Math.hypot(now.x - other.x, now.y - other.y);
    if (before < 1 || after < 1) return { zoom: 1, turn: 0 };
    let turn = 0;
    if (before >= NEAR && after >= NEAR) {
      const by = Math.atan2(now.y - other.y, now.x - other.x) - Math.atan2(was.y - other.y, was.x - other.x);
      turn = Math.atan2(Math.sin(by), Math.cos(by));
    }
    if (!this.turning) {
      this.gone += turn;
      this.turning = Math.abs(this.gone) >= TURN_FROM;
      turn = 0;
    }
    return { zoom: before / after, turn };
  }
}
