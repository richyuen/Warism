/** A hero's picture from above, its tint (ROADMAP R332): no import of the GL, for the tests too. */

/**
 * The least brightness (its brightest channel, 0–1) of a picture's tint from above (ROADMAP R332; critic run 96,
 * R96-N4): its outline and tracks are near black, and in Germany's land tint (46, 46, 46 of 255) the Maus at 60 m/px
 * was a dark blob, its gun and turret lost. A darker tint is lifted toward white to it; the other heroes' tints (each
 * brightest channel 0.6 or more) are drawn as they are. Brightness, not lightness: the T28's blue (luma 0.34) and
 * the T-42's red (0.31) read by their hue, a grey only by its lightness.
 */
export const HERO_TOP_BRIGHT = 0.5;

/** A nation's tint (0–1) as a picture from above is drawn in it: its brightest channel no less than HERO_TOP_BRIGHT. */
export function heroTopTint(t: readonly [number, number, number]): [number, number, number] {
  const top = Math.max(t[0], t[1], t[2]);
  if (top >= HERO_TOP_BRIGHT) return [t[0], t[1], t[2]];
  const k = (HERO_TOP_BRIGHT - top) / (1 - top);
  return [t[0] + (1 - t[0]) * k, t[1] + (1 - t[1]) * k, t[2] + (1 - t[2]) * k];
}
