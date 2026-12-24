/**
 * A battle that stands still (ROADMAP R502; critic run 103, R103-N2): for `STILL_HOURS` of the rules' clock no ball is
 * gained or lost and neither side is the weaker by more than a scratch. A battle in the player's hand has no limit of its
 * own, so it can stand so for good; the page says it and names the ways out. Of the picture alone: it reads the battle and
 * gives it nothing. By what is lost and not by who moves: the AI's infantry mills about before a tank it cannot hurt.
 */
import type { Battle, SideId } from './battle';

/** Two minutes of the battle's clock (an hour and a half of the rules' to a second). */
export const STILL_HOURS = 180;
/** A side that loses this share of what it had within `STILL_HOURS` is in a fight. */
export const STILL_LOSS = 0.04;

interface Mark {
  hour: number;
  balls: readonly [number, number];
  left: readonly [number, number];
}

const inField = (b: Battle, side: SideId) => b.elements.filter((e) => e.side === side && !e.out && !e.fled);
/** A side's strength in the field: each element's share of its full number, a hero's its health. */
const strength = (b: Battle, side: SideId): number => inField(b, side).reduce((n, e) => n + (e.health ?? e.units / e.rule.size), 0);
const markOf = (b: Battle): Mark => ({ hour: b.hour, balls: [inField(b, 0).length, inField(b, 1).length], left: [strength(b, 0), strength(b, 1)] });

/** Something has come of the time since `m`. */
const stirred = (b: Battle, m: Mark): boolean =>
  ([0, 1] as const).some((s) => inField(b, s).length !== m.balls[s] || strength(b, s) < m.left[s] * (1 - STILL_LOSS));

export class Standstill {
  private mark: Mark | null = null;
  /** The hour from which nothing has come of it. */
  private since = 0;

  /** Whether `b` stands still as it is now; asked as often as the battle is stepped. */
  watch(b: Battle): boolean {
    if (b.over || b.conceded !== null) {
      this.mark = null;
      return false;
    }
    if (!this.mark || b.hour < this.mark.hour || stirred(b, this.mark)) {
      this.mark = markOf(b);
      this.since = b.hour;
    } else if (b.hour - this.mark.hour >= STILL_HOURS) this.mark = markOf(b); // the next stretch by what is left now: a slow bleed does not add up to a fight
    return b.hour - this.since >= STILL_HOURS;
  }

  /** An order of the player's: from now on. */
  reset(): void {
    this.mark = null;
  }
}
