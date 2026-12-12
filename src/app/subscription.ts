import type { Camera } from '../render/camera';
import { tierOf, type Subscription } from '../shared/protocol';

/** The subscribed box is the view and this much more, each way. */
export const SUBSCRIPTION_PAD = 1.25;

/**
 * A touch screen's box (ADR-1251): the view and half of it more each way. A finger's pan or pinch keeps the box it
 * found while the box holds what a desk's view would ask for (`subscriptionHolds`), so the first moves of a gesture
 * ask the worker for nothing: a pan of some three eighths of the view each way, any zoom in within a tier. A phone's
 * view is small: its box is about a desk view's (390 × 844 CSS px padded so is 780 × 1,688; 1,280 × 720 by a quarter is
 * 1,600 × 900).
 */
export const TOUCH_SUBSCRIPTION_PAD = 2;

/**
 * Interest management (SPEC §8): what a view of `viewW` × `viewH` CSS px asks the worker for (its
 * box padded by 25%, its tier, whether it is sent elements: from T1, PLAN 7.21c1), and a key that
 * says when to ask again: the view asks when the key has changed.
 *
 * The key is the box rounded to a step that is a part of the box: a power of two of cells
 * between a 32nd and a 16th of the box's smaller half-size (about 14 to 28 px on a view 720 px
 * high), and the step itself. The pad is a fifth of the box's half-size, more than three steps.
 * So of two cameras with one key, the view of each is inside the box of the other: the worker,
 * which has the box it was last told, has the view.
 *
 * (PLAN 2.7n2: the step was a quarter cell at every zoom. That is a pixel at the world view and
 * 4,892 px at 1 m/px: there a pan of two screens asked nothing, and the worker went on sending
 * the elements of a box the view had left.)
 */
export function viewSubscription(cam: Camera, viewW: number, viewH: number, kmPerCell: number, pad = SUBSCRIPTION_PAD): { sub: Subscription; key: string } {
  const hw = (viewW / 2 / cam.scale) * pad;
  const hh = (viewH / 2 / cam.scale) * pad;
  const tier = tierOf((kmPerCell * 1000) / cam.scale);
  const sub: Subscription = { bbox: [cam.cx - hw, cam.cy - hh, cam.cx + hw, cam.cy + hh], z: Math.log2(cam.scale), tier, wantsElements: tier >= 1 };
  const exp = Math.floor(Math.log2(Math.min(hw, hh) / 16));
  const step = 2 ** exp;
  return { sub, key: `${tier}|${exp}|${sub.bbox.map((v) => Math.round(v / step)).join(',')}` };
}

/**
 * Whether a finger's frame keeps the subscription `sub` (ADR-1251): the zoom of `cam` is at its tier, and the view of
 * `cam` padded as a desk's box (SUBSCRIPTION_PAD) is inside its box, the nearer way round a map that loops (`wrapW`,
 * its width in cells; 0 where it has edges). A new box was sent each time the camera had moved a few px (the key's
 * step), a snapshot a tenth of a second from a gesture's first frame: the view's frames were the worker's
 * snapshot's too.
 */
export function subscriptionHolds(sub: Subscription, cam: Camera, viewW: number, viewH: number, kmPerCell: number, wrapW = 0): boolean {
  if (tierOf((kmPerCell * 1000) / cam.scale) !== sub.tier) return false;
  const [x0, y0, x1, y1] = sub.bbox;
  const hw = (viewW / 2 / cam.scale) * SUBSCRIPTION_PAD;
  const hh = (viewH / 2 / cam.scale) * SUBSCRIPTION_PAD;
  let dx = cam.cx - (x0 + x1) / 2;
  if (wrapW > 0) dx -= wrapW * Math.round(dx / wrapW);
  const dy = cam.cy - (y0 + y1) / 2;
  return Math.abs(dx) + hw <= (x1 - x0) / 2 && Math.abs(dy) + hh <= (y1 - y0) / 2;
}

/**
 * Whether a finger on the map keeps the box `sub` it found (ADR-1252): where `subscriptionHolds` does, and at T0 wherever
 * the camera stays at T0. A box of T0 asks for no elements and no fire (`wantsElements`, PLAN 7.21c1): of what the worker
 * sends, only the events of a place go by it. A zoom out at the world's tier outgrew the box every half a level, and a
 * pan there crosses a continent: each was a new box, a snapshot taken in under the fingers. The view's own box goes when
 * the finger lifts.
 */
export function fingerKeepsBox(sub: Subscription, cam: Camera, viewW: number, viewH: number, kmPerCell: number, wrapW = 0): boolean {
  if (sub.tier === 0 && tierOf((kmPerCell * 1000) / cam.scale) === 0) return true;
  return subscriptionHolds(sub, cam, viewW, viewH, kmPerCell, wrapW);
}
