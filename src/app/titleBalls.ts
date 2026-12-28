/**
 * The title's countryballs (ROADMAP R287): a 1938 nation's ball as the map draws it (`drawBall2d`, its flag from the
 * scenario's table), as an image for a page with no map yet.
 */
import { drawBall2d, type Prop2d } from '../render/units/ball2d';
import { BALL_R } from '../render/units/ballShader';
import { DRESS_NAMES, DRESSES, type DressName } from '../render/units/dress';
import { tagFlagCanvas } from './flagStore';

/** What a ball of the title wears and where it looks. */
export interface TitleBall {
  prop: Prop2d;
  look: 1 | -1;
  /** Angry eyes (R302: the title's battle). */
  angry?: boolean;
  /** The eyes' height, a share of theirs (R303: squinting when hit). */
  open?: number;
}

/** The radius the balls are drawn at, px: the page shows them smaller. */
const R = 64;
/**
 * Half the side of a ball's image by what it wears, in the shader's ball units (the ball itself is BALL_R): to a hull's
 * bow, a helmet's crown, the treads' ends. The style sheet sizes the images by the same figures (`.title-ball`).
 */
export const TITLE_BALL_HALF: Readonly<Record<Prop2d, number>> = {
  none: 1, helmet: 1.15, treads: 1.25, wheels: 1.25, hull: 1.8,
  // An earlier time's (R524): as far as its shapes reach.
  ...(Object.fromEntries(DRESS_NAMES.map((d) => [d, DRESSES[d].quad])) as Record<DressName, number>),
};

const urls = new Map<string, string | null>();

/** The image of `tag`'s ball (a data URL, square, the ball's centre in the middle), or null for a tag with no flag. */
export function titleBallUrl(tag: string, { prop, look, angry = false, open = 1 }: TitleBall): string | null {
  const key = `${tag}|${prop}|${look}|${angry}|${open}`;
  const had = urls.get(key);
  if (had !== undefined) return had;
  const flag = tagFlagCanvas(tag);
  let url: string | null = null;
  if (flag) {
    const half = Math.ceil((TITLE_BALL_HALF[prop] * R) / BALL_R);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2 * half;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Its tint, seen beside a helmet: the colour of the flag's first pixel.
      const [r, g, b] = flag.getContext('2d')!.getImageData(0, 0, 1, 1).data;
      drawBall2d(ctx, half, half, R, { flag, tint: `rgb(${r}, ${g}, ${b})`, look, prop, angry, open });
      url = canvas.toDataURL();
    }
  }
  urls.set(key, url);
  return url;
}
