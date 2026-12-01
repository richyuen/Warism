/**
 * The played nation's alerts (ROADMAP R281, ADR-1212): what it is told of at once. The worker sends the rows since its last
 * message (`alerts`); each is shown once, until closed, or it is ten days of the game old and was shown long enough to read.
 */
import type { TickerRow } from './history';

export const PLAYER_ALERT_HOURS = 240;
export const PLAYER_ALERT_MIN_MS = 10_000;
/** At most this many at once, the newest. */
export const PLAYER_ALERTS_MAX = 3;

export interface PlayerAlert {
  row: TickerRow;
  at: number;
}

/** The alerts after a statistics message at `tick`, `nowMs`; none of another world's or with no nation played. The same array when nothing changed. */
export function nextPlayerAlerts(shown: readonly PlayerAlert[], fresh: readonly TickerRow[], player: number, tick: number, nowMs: number): readonly PlayerAlert[] {
  if (player === 0) return shown.length === 0 ? shown : [];
  // An undo or a load goes back: a row not yet come is of the world left.
  const kept = shown.filter((a) => a.row.tick <= tick && !(tick - a.row.tick >= PLAYER_ALERT_HOURS && nowMs - a.at >= PLAYER_ALERT_MIN_MS));
  const known = new Set(kept.map((a) => a.row.i));
  const add = fresh.filter((r) => !known.has(r.i)).map((row) => ({ row, at: nowMs }));
  if (add.length === 0 && kept.length === shown.length) return shown;
  return [...kept, ...add].slice(-PLAYER_ALERTS_MAX);
}
