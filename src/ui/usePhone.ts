import { useEffect, useState } from 'preact/hooks';

/**
 * A phone's screen, upright (its width) or on its side (its height; the user's report: in
 * landscape the news filled the view too). The style sheet's `@media (max-width: 600px),
 * (max-height: 500px)`, which this must match.
 */
export const PHONE_QUERY = '(max-width: 600px), (max-height: 500px)';

/**
 * A phone upright (ROADMAP R447, ADR-1373): its width alone. There the bottom bar is one row and the rest of it is in
 * the More drawer; on its side the bar has the width for all of it. The style sheet's `(max-width: 600px)` blocks.
 */
export const UPRIGHT_QUERY = '(max-width: 600px)';

/**
 * A desk's view too narrow for the legend opened beside the war row (R200, critic run 86, R86-N2: at 680 to 760 px the
 * sea-control legend took 315 px of 700 and no war was shown): there the legend is folded to its title until clicked, at
 * the top left as a phone's (R203, ADR-1140 (b)). The style sheet's `(max-width: 800px)` blocks, which this must match.
 */
export const NARROW_DESK_QUERY = '(max-width: 800px)';

/**
 * A touch screen (a phone, an iPad: the user's reports, R299): no right click, and a long press is the selection box, so a
 * nation's menu is reached by the Diplomacy toggle (PLAN 7.175d) whatever the screen's size. Any of its pointers coarse:
 * with a mouse or a trackpad attached the screen is still there (R299b).
 */
export const TOUCH_QUERY = '(any-pointer: coarse)';

/**
 * An iPad, a trackpad or a mouse attached or not (R299b, the user's: its trackpad gives no right click the map reads).
 * iPadOS Safari names itself a Mac ("Macintosh") since iPadOS 13; a Mac has no touch points, an iPad has five.
 */
export function isIPad(nav: { userAgent: string; maxTouchPoints?: number } | undefined = typeof navigator === 'undefined' ? undefined : navigator): boolean {
  if (!nav) return false;
  return /iPad/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && (nav.maxTouchPoints ?? 0) > 1);
}

/** A touch screen with no mouse or trackpad attached: hover none, its main pointer a finger (ADR-1152). */
export const TOUCH_GPU_QUERY = '(hover: none) and (pointer: coarse)';

/**
 * Whether the device draws as a phone (ADR-1152, ADR-1243, ADR-1262): a touch screen with nothing attached, or an iPad
 * with a trackpad or a mouse attached (the user's: "iPad performance is basically same as iPhone"). Its GPU is a
 * tablet's either way; the trackpad only makes the main pointer fine.
 */
export function drawsAsPhone(
  matches: (query: string) => boolean = (q) => typeof matchMedia === 'function' && matchMedia(q).matches,
  nav: { userAgent: string; maxTouchPoints?: number } | undefined = typeof navigator === 'undefined' ? undefined : navigator,
): boolean {
  return matches(TOUCH_GPU_QUERY) || isIPad(nav);
}

/** Whether the Diplomacy toggle is wanted beside a phone's size: a touch screen or an iPad, kept as it changes. */
export function useTouch(): boolean {
  const coarse = useMedia(TOUCH_QUERY);
  return coarse || isIPad();
}

/** Whether the view is a phone's, kept as it changes (a rotation, a resize). */
export function usePhone(): boolean {
  return useMedia(PHONE_QUERY);
}

/** Whether the view is a phone's upright, kept as it changes. */
export function useUpright(): boolean {
  return useMedia(UPRIGHT_QUERY);
}

/** Whether a media query matches, kept as it changes. */
export function useMedia(text: string): boolean {
  const query = typeof window === 'undefined' ? null : window.matchMedia(text);
  const [phone, setPhone] = useState(query?.matches ?? false);
  useEffect(() => {
    if (!query) return;
    const on = (): void => setPhone(query.matches);
    on();
    query.addEventListener('change', on);
    return () => query.removeEventListener('change', on);
  }, []);
  return phone;
}
