/**
 * Where the map's camera hands a battle fought by hand over to the diorama's (ROADMAP R395, ADR-1316): at the zoom
 * where a ball of the map and one of the diorama are as large on the screen. The map stops there, tells the diorama
 * how large its balls are and where the enemy stands from the formation pressed, and the diorama opens from the height
 * that shows its own so, the enemy on the same side, and does the rest of the way down.
 */
export interface BattleHandover {
  /** The width of a ball on the map, CSS px. */
  ballPx: number;
  /** The way from the player's men to the enemy's on the map (east, south), or null where they stand as one. */
  facing: [number, number] | null;
}

/** A ball's width where the map stops coming from farther out, as a share of the view's height, and at least this many px. */
const FAR_SHARE_UPRIGHT = 1 / 130;
const FAR_SHARE = 1 / 85;
const FAR_LEAST_PX = 6;
/** And at the most, coming from closer, until the diorama has told its own (a game's battle: 9 px of 852 upright, 32 of 900 across). */
const NEAR_SHARE_UPRIGHT = 0.011;
const NEAR_SHARE = 0.036;
const UPRIGHT = 0.85;
/** A fleet's are larger: a ship of the map is never as small as a man. */
const SEA = 2;

/**
 * The width of a ball at the handover, for a view of `w` by `h` whose balls are `now` px wide: from farther out the
 * map comes down to the least of it; closer than that it stays at its zoom; closer than the diorama's own view it goes
 * back out to that. `home` is a ball's width in that view, once the diorama has told it: a guess until then.
 */
export function handoverBallPx(w: number, h: number, now: number, sea: boolean, home: number | null = null): number {
  if (home !== null) return Math.min(now, home);
  const k = sea ? SEA : 1;
  const upright = w / Math.max(1, h) < UPRIGHT;
  const far = Math.max(FAR_LEAST_PX, h * (upright ? FAR_SHARE_UPRIGHT : FAR_SHARE)) * k;
  const near = Math.max(far, h * (upright ? NEAR_SHARE_UPRIGHT : NEAR_SHARE) * k);
  return Math.min(near, Math.max(far, now));
}

/** A handover as a message between the two pages gave it, or null: only its shape is taken. */
export function handoverOf(x: unknown): BattleHandover | null {
  const d = x as { ballPx?: unknown; facing?: unknown } | null | undefined;
  if (typeof d?.ballPx !== 'number' || !(d.ballPx > 0) || !Number.isFinite(d.ballPx)) return null;
  const f = d.facing;
  const way = Array.isArray(f) && f.length === 2 && f.every((v) => typeof v === 'number' && Number.isFinite(v)) && Math.hypot(f[0] as number, f[1] as number) > 1e-6;
  return { ballPx: d.ballPx, facing: way ? [f[0] as number, f[1] as number] : null };
}
