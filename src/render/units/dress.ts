/**
 * What a ball wears and rides in a time before 1938's (ROADMAP R524, ADR-1414): the hats of the foot, the cavalry's
 * horse, a field gun and the ships of sail and steam. Each is a list of plain shapes in ball units, x toward the facing
 * and y down, some behind the ball and some in front of it, in the order they are drawn. The shader (`ballShader.ts`,
 * `dressGlsl`) and the overlay's balls (`ball2d.ts`, `drawDress`) are both made from the one list, so that a formation's
 * marker wears what its battalions wear.
 */

/** A shape's colour, 0–1. */
export type Rgb = readonly [number, number, number];

/** A shape: a rod with round ends, a box with round corners, an oval, or a convex polygon, its corners clockwise on the screen. */
export type Shape = { readonly fill: Rgb; /** Its outline, a share of the props' (`BARREL_OUTLINE` for a thin rod): 1 when not given. */ readonly line?: number } & (
  | { readonly rod: readonly [x0: number, y0: number, x1: number, y1: number]; readonly half: number }
  | { readonly box: readonly [cx: number, cy: number, hx: number, hy: number]; readonly round: number }
  | { readonly oval: readonly [cx: number, cy: number, rx: number, ry: number] }
  | { readonly poly: readonly (readonly [number, number])[] }
);

export interface Dress {
  readonly behind: readonly Shape[];
  readonly front: readonly Shape[];
  /** Where the whole flag is drawn: below a hat's brim, above a deck or a horse's back, or on the disc as it is. */
  readonly flag: 'below' | 'above' | 'whole';
  /** The sprite's quad, in the ball's squares: as far as its shapes reach. */
  readonly quad: number;
  /** Its bob on the march: ball units up at its height, and bobs a second. */
  readonly bob: readonly [number, number];
}

const INK: Rgb = [0.13, 0.13, 0.15];
const FELT: Rgb = [0.24, 0.27, 0.36];
const BLACK: Rgb = [0.2, 0.2, 0.24];
const BRASS: Rgb = [0.86, 0.68, 0.28];
const BRONZE: Rgb = [0.74, 0.56, 0.26];
const CLOTH: Rgb = [0.93, 0.9, 0.81];
const RED: Rgb = [0.76, 0.2, 0.16];
const HAT: Rgb = [0.47, 0.36, 0.25];
const FUR: Rgb = [0.52, 0.46, 0.4];
const SPOKE: Rgb = [0.72, 0.66, 0.56];
const BAY: Rgb = [0.5, 0.31, 0.18];
const MANE: Rgb = [0.24, 0.16, 0.11];
const WOOD: Rgb = [0.5, 0.36, 0.22];
const OAK: Rgb = [0.25, 0.19, 0.15];
const OCHRE: Rgb = [0.87, 0.74, 0.46];
const SMOKE: Rgb = [0.78, 0.78, 0.76];
const WOOL: Rgb = [0.36, 0.27, 0.2];
const MADDER: Rgb = [0.74, 0.15, 0.15];
const FELTED: Rgb = [0.95, 0.94, 0.9];
const IRON: Rgb = [0.23, 0.25, 0.29];
const BUFF: Rgb = [0.85, 0.74, 0.52];

const THIN = 0.45;
/** An upright shape from `top` to `foot`, `a` wide to either side at its top and `b` at its foot, about `cx`. */
const upright = (cx: number, top: number, a: number, foot: number, b: number): readonly (readonly [number, number])[] => [
  [cx - a, top],
  [cx + a, top],
  [cx + b, foot],
  [cx - b, foot],
];
/** A row of tufts of fur. */
const tufts = (xs: readonly number[], y: number, r: number): readonly Shape[] => xs.map((x): Shape => ({ oval: [x, y, r, r], fill: FUR, line: 0.8 }));
/** A square sail about a mast at `x`. */
const sail = (x: number, top: number, a: number, foot: number, b: number): Shape => ({ poly: upright(x, top, a, foot, b), fill: CLOTH, line: 0.7 });
/** The visor and the neck's guard of a leather helmet. */
const VISOR: Shape = { box: [0.1, -0.41, 0.82, 0.07], round: 0.06, fill: INK, line: 0.5 };
const mast = (x: number, top: number): Shape => ({ rod: [x, 0.35, x, top], half: 0.05, fill: WOOD, line: THIN });
/** A wooden hull from the stern to the bow, its ports on a pale band. */
const HULL: readonly Shape[] = [
  { rod: [1.4, 0.38, 1.82, 0.02], half: 0.045, fill: WOOD, line: THIN },
  { poly: [[-1.42, 0.24], [1.62, 0.34], [1.18, 0.95], [-1.16, 0.95]], fill: OAK },
  { poly: [[-1.29, 0.47], [1.44, 0.51], [1.34, 0.65], [-1.25, 0.63]], fill: OCHRE, line: 0 },
];
const ports = (n: number): readonly Shape[] => Array.from({ length: n }, (_, i): Shape => ({ box: [-1.02 + (i * 2.1) / (n - 1), 0.56, 0.075, 0.055], round: 0.01, fill: INK, line: 0 }));
/** An iron hull, straight from the stern to the ram under its bow, the edge of its belt and a line of red at the water. */
const IRON_HULL: readonly Shape[] = [
  { poly: [[-1.44, 0.3], [1.38, 0.3], [1.74, 0.86], [1.2, 0.95], [-1.18, 0.95]], fill: IRON },
  { box: [-0.02, 0.36, 1.34, 0.035], round: 0.01, fill: CLOTH, line: 0 },
  { box: [0.02, 0.86, 1.2, 0.05], round: 0.02, fill: RED, line: 0 },
  { rod: [-0.96, 0.72, 0.98, 0.72], half: 0.025, fill: INK, line: 0 },
];
/** Two masts either side of the ball, all their sails set, and the mainmast's over it. */
const SAILS: readonly Shape[] = [mast(-1.0, -1.45), mast(0, -1.76), mast(1.04, -1.52), sail(-1.0, -0.62, 0.36, 0.14, 0.44), sail(-1.0, -1.32, 0.26, -0.7, 0.35), sail(1.04, -0.66, 0.4, 0.12, 0.48), sail(1.04, -1.4, 0.28, -0.74, 0.39), sail(0, -1.64, 0.32, -0.92, 0.5)];

/** What each look wears, by its name (`UnitTypeLook`'s families: `DRESS_OF` of `ballShader.ts`). */
export const DRESSES = {
  /** The line of every army of the 1840s: a stiff cap, its visor, a plate and a pompon. */
  shako: {
    behind: [],
    front: [
      { oval: [0, -1.2, 0.12, 0.12], fill: RED, line: 0.6 },
      { poly: upright(0, -1.12, 0.64, -0.42, 0.6), fill: FELT },
      { box: [0, -1.03, 0.6, 0.07], round: 0.02, fill: CLOTH, line: 0.4 },
      { oval: [0.2, -0.72, 0.15, 0.15], fill: BRASS, line: 0.5 },
      { box: [0.16, -0.4, 0.78, 0.065], round: 0.06, fill: INK, line: 0.5 },
    ],
    flag: 'below',
    quad: 1.38,
    bob: [0.2, 2.2],
  },
  /** The line of 1805: a felt hat turned up before and behind, its points to either side, with a white edge, a cockade and a plume. */
  bicorne: {
    behind: [
      { rod: [0.3, -1.0, 0.36, -1.34], half: 0.09, fill: RED, line: 0.6 },
      { poly: [[-1.0, -0.56], [-0.62, -1.04], [0, -1.2], [0.62, -1.04], [1.0, -0.56]], fill: INK, line: 0.8 },
    ],
    front: [
      { poly: [[-1.2, -0.52], [-0.66, -0.92], [0, -1.02], [0.66, -0.92], [1.2, -0.52], [0.62, -0.38], [-0.62, -0.38]], fill: BLACK, line: 0.8 },
      { rod: [-1.13, -0.56, -0.65, -0.89], half: 0.035, fill: CLOTH, line: 0 },
      { rod: [-0.65, -0.89, 0, -0.98], half: 0.035, fill: CLOTH, line: 0 },
      { rod: [0, -0.98, 0.65, -0.89], half: 0.035, fill: CLOTH, line: 0 },
      { rod: [0.65, -0.89, 1.13, -0.56], half: 0.035, fill: CLOTH, line: 0 },
      { oval: [0.34, -0.74, 0.14, 0.14], fill: CLOTH, line: 0.4 },
      { oval: [0.34, -0.74, 0.07, 0.07], fill: RED, line: 0 },
    ],
    flag: 'below',
    quad: 1.47,
    bob: [0.2, 2.2],
  },
  /** Militia and insurgents: the broad felt hat of 1848 with its feather. */
  feltHat: {
    behind: [{ poly: [[-0.98, -1.2], [-0.62, -1.14], [-0.36, -0.78], [-0.44, -0.6], [-0.8, -0.86]], fill: CLOTH, line: 0.7 }],
    front: [
      { box: [0, -0.74, 0.52, 0.36], round: 0.26, fill: HAT },
      { box: [0, -0.56, 0.48, 0.07], round: 0.02, fill: RED, line: 0 },
      { box: [0, -0.42, 1.12, 0.09], round: 0.085, fill: HAT, line: 0.7 },
    ],
    flag: 'below',
    quad: 1.34,
    bob: [0.2, 2.2],
  },
  /** The mountaineers of the Caucasus: a tall hat of fur, its tufts about it and no brim. */
  furHat: {
    behind: [],
    front: [
      ...tufts([-0.52, -0.18, 0.18, 0.52], -1.04, 0.21),
      ...tufts([-0.62, 0.62], -0.76, 0.2),
      ...tufts([-0.6, -0.3, 0, 0.3, 0.6], -0.5, 0.2),
      { box: [0, -0.77, 0.62, 0.34], round: 0.2, fill: FUR, line: 0 },
    ],
    flag: 'below',
    quad: 1.34,
    bob: [0.2, 2.2],
  },
  /** Cavalry: the ball rides. */
  horse: {
    behind: [
      { rod: [-0.92, 0.6, -1.3, 1.08], half: 0.1, fill: MANE, line: 0.6 },
      { rod: [-0.5, 0.8, -0.42, 1.34], half: 0.1, fill: MANE, line: 0.6 },
      { rod: [0.56, 0.8, 0.5, 1.34], half: 0.1, fill: MANE, line: 0.6 },
    ],
    front: [
      { rod: [-0.74, 0.8, -0.86, 1.34], half: 0.1, fill: BAY, line: 0.6 },
      { rod: [0.8, 0.8, 0.94, 1.32], half: 0.1, fill: BAY, line: 0.6 },
      // Its mane behind the neck, the body, the neck, an ear and the long head.
      { rod: [0.62, 0.42, 1.0, -0.36], half: 0.16, fill: MANE, line: 0.7 },
      { rod: [-0.7, 0.67, 0.68, 0.67], half: 0.33, fill: BAY },
      { poly: [[1.02, -0.42], [1.3, -0.3], [1.02, 0.66], [0.56, 0.5]], fill: BAY, line: 0.8 },
      { oval: [0.7, 0.62, 0.27, 0.24], fill: BAY, line: 0 },
      { poly: [[1.06, -0.62], [1.2, -0.4], [1.04, -0.4]], fill: BAY, line: 0.6 },
      { rod: [1.16, -0.32, 1.46, 0.02], half: 0.15, fill: BAY, line: 0.7 },
      { oval: [1.17, -0.33, 0.035, 0.045], fill: INK, line: 0 },
    ],
    flag: 'above',
    quad: 1.7,
    bob: [0.16, 3],
  },
  /** A field gun: a bronze barrel on two high wheels, its trail behind. */
  fieldGun: {
    behind: [
      { rod: [0.4, 0.5, -1.36, 1.0], half: 0.1, fill: WOOD, line: 0.6 },
      { rod: [0.2, 0.12, 1.5, -0.24], half: 0.17, fill: BRONZE, line: 0.6 },
      { rod: [1.5, -0.24, 1.58, -0.26], half: 0.2, fill: BRONZE, line: 0.6 },
    ],
    front: [
      { oval: [0.66, 0.66, 0.47, 0.47], fill: WOOD, line: 0.6 },
      { oval: [0.66, 0.66, 0.35, 0.35], fill: SPOKE, line: 0.4 },
      { rod: [0.33, 0.66, 0.99, 0.66], half: 0.045, fill: WOOD, line: 0 },
      { rod: [0.66, 0.33, 0.66, 0.99], half: 0.045, fill: WOOD, line: 0 },
      { rod: [0.43, 0.43, 0.89, 0.89], half: 0.045, fill: WOOD, line: 0 },
      { rod: [0.43, 0.89, 0.89, 0.43], half: 0.045, fill: WOOD, line: 0 },
      { oval: [0.66, 0.66, 0.11, 0.11], fill: BRONZE, line: 0.5 },
    ],
    flag: 'whole',
    quad: 1.84,
    bob: [0.07, 5],
  },
  /** A ship under sail. */
  sail: {
    behind: SAILS,
    front: [...HULL, ...ports(8)],
    flag: 'above',
    quad: 1.9,
    bob: [0.06, 0.8],
  },
  /** A paddle steamer: a funnel and its smoke, sails furled on two masts, a paddle box amidships. */
  steam: {
    behind: [
      { oval: [-1.02, -1.1, 0.15, 0.13], fill: SMOKE, line: 0.5 },
      { oval: [-0.72, -1.26, 0.22, 0.17], fill: SMOKE, line: 0.5 },
      { oval: [-0.36, -1.36, 0.24, 0.2], fill: SMOKE, line: 0.5 },
      mast(-1.08, -0.94),
      mast(1.08, -1.3),
      { rod: [-1.46, -0.6, -0.7, -0.6], half: 0.08, fill: CLOTH, line: 0.6 },
      { rod: [0.68, -0.76, 1.48, -0.76], half: 0.08, fill: CLOTH, line: 0.6 },
      { poly: upright(0.02, -1.42, 0.21, -0.5, 0.21), fill: INK },
      { box: [0.02, -1.2, 0.2, 0.07], round: 0.01, fill: OCHRE, line: 0 },
    ],
    front: [
      ...HULL,
      { oval: [-0.1, 0.56, 0.42, 0.42], fill: CLOTH, line: 0.8 },
      ...[0, 1, 2, 3].map((k): Shape => {
        const [x, y] = [0.33 * Math.cos((k * Math.PI) / 4), 0.33 * Math.sin((k * Math.PI) / 4)];
        return { rod: [-0.1 - x, 0.56 - y, -0.1 + x, 0.56 + y], half: 0.04, fill: OAK, line: 0 };
      }),
      { oval: [-0.1, 0.56, 0.12, 0.12], fill: OAK, line: 0 },
    ],
    flag: 'above',
    quad: 1.9,
    bob: [0.06, 0.8],
  },
  /** Prussia's line from 1842, Russia's and Sweden's after it (ROADMAP R557): a tall leather helmet, its spike and its plate of brass. */
  spikedHelmet: {
    behind: [],
    front: [
      { poly: [[-0.04, -1.62], [0.04, -1.62], [0.13, -1.06], [-0.13, -1.06]], fill: BRASS, line: 0.5 },
      { box: [0, -0.73, 0.62, 0.36], round: 0.35, fill: BLACK },
      { oval: [0, -1.07, 0.24, 0.08], fill: BRASS, line: 0.4 },
      { oval: [0.2, -0.7, 0.26, 0.23], fill: BRASS, line: 0.5 },
      VISOR,
    ],
    flag: 'below',
    quad: 1.68,
    bob: [0.2, 2.2],
  },
  /** Bavaria's line for the whole century, Austria's in 1805 (R557): a leather helmet under a crest of wool from the brow to the neck. */
  crestedHelmet: {
    behind: [],
    front: [
      { box: [0, -0.72, 0.6, 0.32], round: 0.28, fill: BLACK },
      { rod: [0.44, -1.04, -0.06, -1.2], half: 0.17, fill: WOOL, line: 0.8 },
      { rod: [-0.06, -1.2, -0.62, -0.98], half: 0.17, fill: WOOL, line: 0.8 },
      { rod: [0.44, -1.04, -0.06, -1.2], half: 0.15, fill: WOOL, line: 0 },
      { rod: [-0.62, -0.98, -0.8, -0.66], half: 0.14, fill: WOOL, line: 0.8 },
      { box: [0.26, -0.62, 0.22, 0.1], round: 0.03, fill: BRASS, line: 0.4 },
      VISOR,
    ],
    flag: 'below',
    quad: 1.42,
    bob: [0.2, 2.2],
  },
  /** The army of the Ottomans from 1827, Egypt's too (R557): a red cap without a brim, its tassel behind. */
  fez: {
    behind: [],
    front: [
      { poly: upright(0, -1.1, 0.42, -0.4, 0.56), fill: MADDER },
      { rod: [0, -1.12, -0.5, -1.06], half: 0.045, fill: INK, line: 0 },
      { rod: [-0.5, -1.06, -0.62, -0.66], half: 0.075, fill: INK, line: 0.4 },
    ],
    flag: 'below',
    quad: 1.2,
    bob: [0.2, 2.2],
  },
  /** The Janissaries (R557): a tall cap of white felt that falls back over the neck, a band of gilt at the brow and in it the case of their spoon. */
  feltCap: {
    behind: [{ poly: [[-0.5, -1.24], [-0.2, -1.1], [-0.72, -0.02], [-1.12, -0.12]], fill: FELTED, line: 0.8 }],
    front: [
      { poly: [[-0.5, -1.24], [0.3, -1.3], [0.54, -0.5], [-0.54, -0.5]], fill: FELTED },
      { box: [0, -0.46, 0.6, 0.09], round: 0.03, fill: BRASS, line: 0.6 },
      { rod: [0.34, -0.5, 0.26, -1.02], half: 0.06, fill: BRASS, line: 0.5 },
    ],
    flag: 'below',
    quad: 1.36,
    bob: [0.2, 2.2],
  },
  /** An ironclad of the 1860s (ROADMAP R559): a hull of iron with a ram, two funnels and their smoke, two bare masts. */
  ironclad: {
    behind: [
      { oval: [-1.0, -1.18, 0.17, 0.14], fill: SMOKE, line: 0.5 },
      { oval: [-0.66, -1.36, 0.23, 0.18], fill: SMOKE, line: 0.5 },
      { oval: [-0.24, -1.5, 0.25, 0.2], fill: SMOKE, line: 0.5 },
      mast(-1.12, -1.0),
      mast(1.12, -1.34),
      { rod: [-1.4, -0.66, -0.84, -0.66], half: 0.04, fill: WOOD, line: THIN },
      { rod: [0.82, -0.86, 1.42, -0.86], half: 0.04, fill: WOOD, line: THIN },
      { poly: upright(-0.36, -1.34, 0.17, -0.5, 0.17), fill: BUFF },
      { box: [-0.36, -1.28, 0.17, 0.08], round: 0.01, fill: INK, line: 0 },
      { poly: upright(0.36, -1.34, 0.17, -0.5, 0.17), fill: BUFF },
      { box: [0.36, -1.28, 0.17, 0.08], round: 0.01, fill: INK, line: 0 },
    ],
    front: [...IRON_HULL, ...ports(6)],
    flag: 'above',
    quad: 1.9,
    bob: [0.06, 0.8],
  },
} as const satisfies Record<string, Dress>;
export type DressName = keyof typeof DRESSES;
export const DRESS_NAMES = Object.keys(DRESSES) as DressName[];

/** How far a dress's shapes reach from the ball's middle, along x or y (tests: its quad holds them). */
export function dressReach(d: Dress): number {
  let r = 0;
  const put = (x: number, y: number, by = 0): void => {
    r = Math.max(r, Math.abs(x) + by, Math.abs(y) + by);
  };
  for (const s of [...d.behind, ...d.front]) {
    if ('rod' in s) {
      put(s.rod[0], s.rod[1], s.half);
      put(s.rod[2], s.rod[3], s.half);
    } else if ('poly' in s) for (const [x, y] of s.poly) put(x, y);
    else {
      const [cx, cy, hx, hy] = 'box' in s ? s.box : s.oval;
      put(Math.abs(cx) + hx, Math.abs(cy) + hy);
    }
  }
  return r;
}

const f = (v: number): string => v.toFixed(4);
const v2 = (x: number, y: number): string => `vec2(${f(x)}, ${f(y)})`;

/** A shape's distance in the shader, from its functions (`sdBox`, `sdSegment`, `sdEllipse`, `sdLine`), at `q`. */
function distance(s: Shape): string {
  if ('rod' in s) return `sdSegment(q, ${v2(s.rod[0], s.rod[1])}, ${v2(s.rod[2], s.rod[3])}, ${f(s.half)})`;
  if ('box' in s) return `sdBox(q, ${v2(s.box[0], s.box[1])}, ${v2(s.box[2], s.box[3])}, ${f(s.round)})`;
  if ('oval' in s) return `sdEllipse(q, ${v2(s.oval[0], s.oval[1])}, ${v2(s.oval[2], s.oval[3])})`;
  return s.poly.map(([x, y], i) => `sdLine(q, ${v2(x, y)}, ${v2(...s.poly[(i + 1) % s.poly.length]!)})`).reduce((a, b) => `max(${a}, ${b})`);
}

/** The shapes drawn over (c, a), in the shader's words: its `over`, the props' outline `pw` and its pixel `aa` (no outline: one past the shape's edge). */
export function dressGlsl(shapes: readonly Shape[]): string {
  return shapes.map((s) => `over(c, a, ${distance(s)}, vec3(${s.fill.map(f).join(', ')}), ${s.line === 0 ? '-2.0 * aa' : `pw * ${f(s.line ?? 1)}`}, aa);`).join('\n      ');
}

const css = (c: Rgb): string => `rgb(${c.map((v) => Math.round(v * 255)).join(', ')})`;

/** The shapes on an overlay, about a ball at (x, y) of `u` px a ball unit looking `look`, their outline `lw` px of `ink`. */
export function drawDress(ctx: CanvasRenderingContext2D, shapes: readonly Shape[], x: number, y: number, u: number, look: 1 | -1, lw: number, ink: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(look * u, u);
  ctx.lineJoin = 'round';
  for (const s of shapes) {
    ctx.fillStyle = css(s.fill);
    ctx.beginPath();
    if ('rod' in s) {
      const [x0, y0, x1, y1] = s.rod;
      const a = Math.atan2(y1 - y0, x1 - x0);
      ctx.arc(x0, y0, s.half, a + Math.PI / 2, a + (3 * Math.PI) / 2);
      ctx.arc(x1, y1, s.half, a - Math.PI / 2, a + Math.PI / 2);
      ctx.closePath();
    } else if ('box' in s) {
      const [cx, cy, hx, hy] = s.box;
      ctx.roundRect(cx - hx, cy - hy, 2 * hx, 2 * hy, s.round);
    } else if ('oval' in s) {
      const [cx, cy, rx, ry] = s.oval;
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    } else {
      s.poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
    }
    ctx.fill();
    if (s.line !== 0) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = (lw * (s.line ?? 1)) / u;
      ctx.stroke();
    }
  }
  ctx.restore();
}
