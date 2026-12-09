/**
 * The heroes' own pictures (ROADMAP R288, the user's request; DATA_SOURCES "Unit sprites"): each of the 14 heroes
 * drawn as the vehicle it is named for, our own drawings from the vehicles' well-known outlines, nothing traced.
 *
 * From the side (R288a), for the countryball look: the vehicle faces +x, flat colours with a dark outline as the
 * balls' props are, and its nation's ball is its crew. The ball's middle is the picture's `ax`, `ay`; what of the
 * picture lies below `ay + SIDE_CUT × SIDE_BALL_R` (a turret's roof, a ship's deck) is drawn over the ball, the rest
 * behind it (`heroLayer.ts`).
 *
 * Units: a ball's radius is SIDE_BALL_R, a picture SIDE_W × SIDE_H, drawn SIDE_PX canvas px a unit.
 */

/** The heroes' unit types, in the order of `data/units/heroes.json`: a picture's number is its place here. */
export const HERO_KINDS = [
  'hero_yamato',
  'hero_o_i',
  'hero_iowa',
  'hero_t28',
  'hero_sovetsky_soyuz',
  'hero_t42',
  'hero_bismarck',
  'hero_maus',
  'hero_hood',
  'hero_tog2',
  'hero_richelieu',
  'hero_char2c',
  'hero_roma',
  'hero_p100',
] as const;
export type HeroKind = (typeof HERO_KINDS)[number];

/** The picture's number of a template or unit named `key` (`template.hero_maus`, `unit.hero_maus`, `hero_maus`), -1 for what is no hero's. */
export function heroKindOf(key: string): number {
  return (HERO_KINDS as readonly string[]).indexOf(key.slice(key.lastIndexOf('.') + 1));
}

/** A side picture's size in its units, the canvas px a unit, and the crew ball's radius in units. */
export const SIDE_W = 240;
export const SIDE_H = 84;
export const SIDE_PX = 2.5;
export const SIDE_BALL_R = 20;
/** How far below the ball's middle the picture begins to cover it, in ball radii: under the eyes (as a hull's deck, R56e). */
export const SIDE_CUT = 0.32;

type G = CanvasRenderingContext2D;

const INK = '#17171a';
const LINE = 1.4;
const TREAD = '#3f4244';
const WHEEL = '#6c7174';
const STEEL = '#5b6063';
const BOOT = '#7c3029';

/** A closed shape through `pts` (x, y pairs): filled, with the outline. */
function poly(g: G, fill: string, pts: readonly number[], line = LINE): void {
  g.beginPath();
  g.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = line;
  g.strokeStyle = INK;
  g.stroke();
}

function rect(g: G, fill: string, x: number, y: number, w: number, h: number, r = 0, line = LINE): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = line;
  g.strokeStyle = INK;
  g.stroke();
}

function disc(g: G, fill: string, x: number, y: number, r: number, line = LINE * 0.7): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = line;
  g.strokeStyle = INK;
  g.stroke();
}

/** A stroke of ink from (x0, y0) to (x1, y1). */
function ink(g: G, x0: number, y0: number, x1: number, y1: number, w = 0.8): void {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.lineWidth = w;
  g.strokeStyle = INK;
  g.lineCap = 'round';
  g.stroke();
}

/** A gun's barrel from (x0, y0) to (x1, y1), `half` to either side, with the outline. */
function barrel(g: G, fill: string, x0: number, y0: number, x1: number, y1: number, half: number, brake = false): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  g.save();
  g.translate(x0, y0);
  g.rotate(Math.atan2(y1 - y0, x1 - x0));
  rect(g, fill, 0, -half, len, 2 * half, half * 0.4, LINE * 0.8);
  if (brake) rect(g, fill, len - 5, -half - 1, 4, 2 * half + 2, 0.6, LINE * 0.8);
  g.restore();
}

/** A row of `n` discs from x0 to x1 at y. */
function row(g: G, fill: string, x0: number, x1: number, y: number, r: number, n: number): void {
  for (let i = 0; i < n; i++) disc(g, fill, x0 + ((x1 - x0) * i) / Math.max(1, n - 1), y, r);
}

/** A run of track from x0 to x1 between `top` and the ground, with `n` road wheels of radius `r`. */
function track(g: G, x0: number, x1: number, top: number, n: number, r: number, rollers = 0): void {
  rect(g, TREAD, x0, top, x1 - x0, GROUND - top, Math.min(7, (GROUND - top) / 2));
  row(g, WHEEL, x0 + r + 2.5, x1 - r - 2.5, GROUND - r - 1.6, r, n);
  if (rollers > 0) row(g, WHEEL, x0 + 12, x1 - 12, top + 3, 1.4, rollers);
}

/** Dots of ink along a line: rivets. */
function rivets(g: G, x0: number, x1: number, y: number, step = 8): void {
  g.fillStyle = INK;
  for (let x = x0; x <= x1; x += step) {
    g.beginPath();
    g.arc(x, y, 0.55, 0, Math.PI * 2);
    g.fill();
  }
}

/** Patches of `fill` inside the shape through `pts`: camouflage. */
function patches(g: G, fill: string, pts: readonly number[], blobs: readonly (readonly [number, number, number, number])[]): void {
  g.save();
  g.beginPath();
  g.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.closePath();
  g.clip();
  g.fillStyle = fill;
  for (const [x, y, rx, ry] of blobs) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Where a tank's tracks stand, and a ship's waterline and deck. */
const GROUND = 76;
const WATER = 74;
const DECK = 62;

/** A picture from the side: where its crew's ball has its middle, and its drawing. */
interface SideArt {
  ax: number;
  ay: number;
  /** A tank's main gun (ROADMAP R337): drawn from here (`sideGun`), and a shot's flash leaves its muzzle (`sideMuzzle`). */
  gun?: SideGun;
  draw(g: G): void;
}

/** A main gun from the side: from (x0, y) to its muzzle at (x1, y), `half` to either side. */
interface SideGun {
  x0: number;
  x1: number;
  y: number;
  half: number;
  brake?: boolean;
}

/** Draws a main gun from the side (`SideArt.gun`). */
const sideGun = (g: G, fill: string, a: SideGun): void => barrel(g, fill, a.x0, a.y, a.x1, a.y, a.half, a.brake);

/** The ball's middle for a roof (or deck) at `y`: the cut is the roof's line. */
const under = (roof: number): number => roof - SIDE_CUT * SIDE_BALL_R;

// ---- the land heroes ----

/** Maus: a slab of a hull behind skirts, a huge turret set back, a long gun with a short one beside it. */
const MAUS: SideArt = {
  ax: 98,
  ay: under(29),
  gun: { x0: 136, x1: 208, y: 39.5, half: 1.9 },
  draw(g) {
    const paint = '#b3a06c';
    const shade = '#8f7f55';
    track(g, 64, 176, 64, 10, 2.5);
    poly(g, paint, [62, 50, 160, 48, 178, 58, 176, 68, 64, 68, 62, 60]);
    for (const x of [92, 122, 150]) ink(g, x, 60, x, 68);
    ink(g, 64, 60, 176, 60);
    barrel(g, shade, 136, 45.5, 162, 45.5, 1.2);
    sideGun(g, shade, MAUS.gun!);
    poly(g, paint, [70, 48, 70, 33, 74, 29, 118, 29, 130, 36, 134, 48]);
    poly(g, shade, [128, 35, 138, 37, 138, 48, 130, 48]);
    ink(g, 84, 29, 84, 48, 0.6);
  },
};

/** O-I: a tall hull, a short thick gun in the middle turret, two small turrets on the bow and one astern. */
const O_I: SideArt = {
  ax: 114,
  ay: under(28),
  gun: { x0: 136, x1: 174, y: 38, half: 2.7 },
  draw(g) {
    const paint = '#877b52';
    const shade = '#6b5f3e';
    track(g, 64, 176, 60, 8, 3.2);
    barrel(g, shade, 168, 50, 186, 50, 1);
    rect(g, paint, 156, 45, 15, 9, 2.5);
    barrel(g, shade, 68, 43, 55, 43, 0.9);
    rect(g, paint, 66, 38, 15, 9, 2.5);
    poly(g, paint, [62, 48, 148, 46, 152, 53, 178, 55, 178, 66, 62, 66]);
    rivets(g, 68, 172, 62);
    ink(g, 62, 58, 178, 58, 0.6);
    sideGun(g, shade, O_I.gun!);
    poly(g, paint, [92, 46, 92, 32, 96, 28, 132, 28, 138, 34, 138, 46]);
    rivets(g, 96, 134, 43, 7);
  },
};

/** T28: no turret at all, low and long, a rounded cast bow with a very long gun out of it, double tracks under skirts. */
const T28: SideArt = {
  ax: 104,
  ay: under(46),
  gun: { x0: 172, x1: 232, y: 54, half: 1.7, brake: true },
  draw(g) {
    const paint = '#5c673f';
    const shade = '#454e2f';
    track(g, 60, 172, 60, 8, 3);
    sideGun(g, shade, T28.gun!);
    rect(g, shade, 58, 56, 116, 8, 2);
    g.beginPath();
    g.moveTo(62, 58);
    g.lineTo(62, 51);
    g.quadraticCurveTo(63, 46, 72, 46);
    g.lineTo(150, 46);
    g.quadraticCurveTo(172, 46, 177, 58);
    g.closePath();
    g.fillStyle = paint;
    g.fill();
    g.lineWidth = LINE;
    g.strokeStyle = INK;
    g.stroke();
    disc(g, shade, 172, 54, 5, LINE);
    rect(g, paint, 128, 41.5, 11, 4.5, 2);
    ink(g, 134, 41.5, 145, 36.5, 1);
    for (const x of [86, 114, 142]) ink(g, x, 56, x, 64, 0.6);
  },
};

/** T-42: three turrets in a row, the tall one in the middle, the bow's and the stern's small; many small wheels. */
const T42: SideArt = {
  ax: 120,
  ay: under(28),
  gun: { x0: 138, x1: 192, y: 37, half: 1.9 },
  draw(g) {
    const paint = '#4d6a3a';
    const shade = '#3a5229';
    track(g, 62, 178, 60, 9, 2.8, 4);
    barrel(g, shade, 72, 45.5, 57, 45.5, 0.9);
    rect(g, paint, 70, 41, 18, 9, 2.5);
    barrel(g, shade, 164, 46, 187, 46, 1.3);
    rect(g, paint, 150, 42, 16, 8, 2.5);
    poly(g, paint, [62, 58, 64, 50, 166, 50, 178, 56, 176, 62, 64, 62]);
    rect(g, paint, 96, 44, 48, 6);
    sideGun(g, shade, T42.gun!);
    poly(g, paint, [100, 44, 100, 32, 104, 28, 134, 28, 140, 34, 140, 44]);
    g.fillStyle = '#b3382e';
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      g.lineTo(109 + 3.4 * Math.cos(a), 37.5 + 3.4 * Math.sin(a));
    }
    g.fill();
  },
};

/** TOG II: very long and narrow, its tracks all the way round a slab side as a tank of 1918, a boxy turret forward. */
const TOG2: SideArt = {
  ax: 130,
  ay: under(27),
  gun: { x0: 150, x1: 210, y: 35, half: 1.5, brake: true },
  draw(g) {
    const paint = '#525d3d';
    const shade = '#3e472e';
    poly(g, TREAD, [56, 60, 64, 46, 170, 46, 184, 58, 180, 72, 170, 76, 66, 76, 58, 70]);
    poly(g, paint, [64, 60, 70, 50, 168, 50, 176, 60, 172, 70, 68, 70]);
    row(g, WHEEL, 70, 168, 73, 1.5, 14);
    rect(g, shade, 96, 54, 12, 12, 1, 0.8);
    rect(g, shade, 132, 54, 12, 12, 1, 0.8);
    rivets(g, 72, 168, 52.5, 6);
    rect(g, paint, 84, 41, 76, 5);
    sideGun(g, shade, TOG2.gun!);
    poly(g, paint, [112, 41, 108, 30, 112, 27, 146, 27, 152, 33, 152, 41]);
  },
};

/** Char 2C: a land ship of 1921, tracks round its whole side, a turret on the bow and a small one astern, in three colours. */
const CHAR_2C: SideArt = {
  ax: 155,
  ay: under(27),
  gun: { x0: 168, x1: 198, y: 34, half: 1.6 },
  draw(g) {
    const paint = '#5a6944';
    const side = [66, 58, 74, 48, 166, 49, 176, 58, 170, 70, 72, 70];
    poly(g, TREAD, [56, 56, 70, 42, 168, 44, 184, 56, 178, 72, 166, 76, 70, 76, 60, 68]);
    poly(g, paint, side);
    patches(g, '#a08a56', side, [[92, 54, 12, 6], [140, 64, 14, 5], [164, 52, 8, 4]]);
    patches(g, '#6e4f3a', side, [[116, 60, 10, 5], [76, 64, 8, 4]]);
    poly(g, 'rgba(0,0,0,0)', side);
    row(g, WHEEL, 74, 164, 73, 1.5, 13);
    ink(g, 66, 39, 54, 37, 1.2);
    rect(g, paint, 64, 34, 16, 9, 2.5);
    rect(g, paint, 82, 37, 38, 7);
    rect(g, STEEL, 96, 32, 4, 5, 1, 0.8);
    rect(g, paint, 118, 39, 34, 6);
    sideGun(g, STEEL, CHAR_2C.gun!);
    poly(g, paint, [140, 40, 140, 31, 144, 27, 166, 27, 170, 31, 170, 40]);
  },
};

/** P.100 Ercole: a riveted hull on four leaf-sprung bogies, a casemate with a turret on it, sand with green. */
const P100: SideArt = {
  ax: 120,
  ay: under(27),
  gun: { x0: 140, x1: 194, y: 34, half: 1.7 },
  draw(g) {
    const paint = '#a1966a';
    const shade = '#7d744f';
    const hull = [64, 60, 66, 48, 150, 48, 176, 56, 172, 62, 66, 62];
    track(g, 64, 176, 60, 8, 3.4, 3);
    for (const x of [82, 110, 138, 164]) ink(g, x - 9, 68.5, x + 3, 68.5, 1.3);
    poly(g, paint, hull);
    patches(g, '#5e6b4a', hull, [[84, 54, 9, 4], [124, 58, 12, 3.5], [160, 55, 7, 3]]);
    poly(g, 'rgba(0,0,0,0)', hull);
    rivets(g, 70, 168, 60, 7);
    poly(g, paint, [84, 48, 88, 40, 146, 40, 154, 48]);
    rivets(g, 92, 146, 45.5, 7);
    sideGun(g, shade, P100.gun!);
    poly(g, paint, [98, 40, 100, 30, 104, 27, 134, 27, 142, 33, 142, 40]);
    rivets(g, 104, 136, 37.5, 6);
  },
};

// ---- the sea heroes ----

/** A ship's hull from `stern` to `bow`: the deck's line through `deck` (x, y pairs, stern to bow), the stem `rake` back at the water. */
function shipHull(g: G, paint: string, deck: readonly number[], rake: number, counter = 5): void {
  const stern = deck[0]!;
  const bow = deck[deck.length - 2]!;
  const keel = WATER + 4;
  const outline = (): void => {
    g.beginPath();
    g.moveTo(stern, deck[1]!);
    for (let i = 2; i < deck.length; i += 2) g.lineTo(deck[i]!, deck[i + 1]!);
    g.quadraticCurveTo(bow - rake * 0.5, WATER - 4, bow - rake, keel);
    g.lineTo(stern + counter, keel);
    g.quadraticCurveTo(stern + 1, WATER, stern, deck[1]!);
    g.closePath();
  };
  outline();
  g.fillStyle = paint;
  g.fill();
  g.save();
  outline();
  g.clip();
  g.fillStyle = BOOT;
  g.fillRect(stern - 2, WATER, bow - stern + 4, keel - WATER + 1);
  g.restore();
  outline();
  g.lineWidth = LINE;
  g.strokeStyle = INK;
  g.stroke();
}

/** A gun turret at `x` standing on `base`, its `guns` toward `dir` (1 the bow, -1 the stern), each a little higher than the last; `half` its length's half. */
function turret(g: G, paint: string, x: number, base: number, dir: number, guns: number, half = 6): void {
  if (base < DECK - 0.5) rect(g, paint, x - half * 0.7, base, half * 1.4, DECK - base);
  for (let k = 0; k < guns; k++) barrel(g, STEEL, x + dir * (half - 1), base - 2.6, x + dir * (half + 13), base - 3.2 - k * 1.5, 0.75);
  poly(g, paint, [x - dir * half, base, x - dir * half, base - 5, x + dir * (half - 3), base - 5.4, x + dir * half, base - 2.2, x + dir * half, base]);
}

/** A funnel from `x`, `w` wide, to `top`, its top `rake` astern, with a dark cap. */
function funnel(g: G, paint: string, x: number, w: number, base: number, top: number, rake = 0): void {
  poly(g, paint, [x, base, x - rake, top, x - rake + w, top, x + w, base]);
  poly(g, '#26282a', [x - rake * 0.9, top + 2.5, x - rake, top, x - rake + w, top, x - rake * 0.9 + w, top + 2.5], LINE * 0.7);
}

/** Yamato: a deck that dips before its turrets and rises to a flared bow, a tall tower, one raked funnel, a raked mast. */
const YAMATO: SideArt = {
  ax: 90,
  ay: under(DECK),
  draw(g) {
    const paint = '#6c7275';
    const upper = '#7d8386';
    ink(g, 104, 57, 96, 24, 1);
    ink(g, 108, 57, 96, 24, 0.7);
    ink(g, 34, DECK, 27, 49, 1);
    turret(g, upper, 56, DECK, -1, 3);
    funnel(g, upper, 112, 11, 57, 38, 6);
    rect(g, upper, 100, 57, 52, 5);
    turret(g, upper, 150, DECK - 5, 1, 3);
    turret(g, upper, 168, DECK, 1, 3);
    rect(g, upper, 126, 50, 16, 7);
    poly(g, upper, [129, 50, 130, 24, 139, 24, 141, 50]);
    for (const y of [30, 36, 43]) rect(g, upper, 127, y, 16, 2.2, 0.6, 0.8);
    rect(g, upper, 128, 20.5, 13, 3.5, 1, 0.9);
    ink(g, 134.5, 20, 134.5, 12, 0.8);
    shipHull(g, paint, [26, DECK, 150, DECK, 176, DECK + 1.2, 198, DECK - 1.5, 216, DECK - 6], 8);
  },
};

/** Iowa: a long narrow bow with a high sheer, two funnels, the first against the tower; dark blue below, grey above. */
const IOWA: SideArt = {
  ax: 84,
  ay: under(DECK),
  draw(g) {
    const paint = '#415470';
    const upper = '#8d969b';
    ink(g, 32, DECK, 28, 50, 1);
    turret(g, upper, 52, DECK, -1, 3);
    rect(g, upper, 98, 57, 54, 5);
    funnel(g, upper, 106, 8, 57, 41, 1);
    funnel(g, upper, 119, 9, 57, 37, 1);
    turret(g, upper, 152, DECK - 5, 1, 3);
    turret(g, upper, 168, DECK, 1, 3);
    rect(g, upper, 128, 49, 14, 8);
    poly(g, upper, [130, 49, 131, 29, 138, 29, 140, 49]);
    rect(g, upper, 129, 25.5, 11, 3.5, 1, 0.9);
    ink(g, 134.5, 25, 134.5, 14, 0.8);
    ink(g, 130, 19, 139, 19, 0.7);
    shipHull(g, paint, [26, DECK, 160, DECK, 190, DECK - 2, 218, DECK - 8], 13);
  },
};

/** Sovetsky Soyuz: a flush deck, a tower as a cone with a wide top, two capped funnels close together. */
const SOVETSKY_SOYUZ: SideArt = {
  ax: 82,
  ay: under(DECK),
  draw(g) {
    const paint = '#5d6467';
    const upper = '#70777a';
    turret(g, upper, 50, DECK, -1, 3);
    rect(g, upper, 100, 56, 52, 6);
    funnel(g, upper, 104, 8, 56, 40, 2);
    funnel(g, upper, 115, 8, 56, 40, 2);
    turret(g, upper, 152, DECK - 5, 1, 3);
    turret(g, upper, 168, DECK, 1, 3);
    poly(g, upper, [126, 56, 130, 30, 140, 30, 144, 56]);
    rect(g, upper, 126, 25, 18, 5, 1.5, 0.9);
    disc(g, upper, 135, 22, 3.2);
    ink(g, 135, 19, 135, 11, 0.8);
    shipHull(g, paint, [26, DECK, 190, DECK, 212, DECK - 3], 7, 8);
    g.fillStyle = '#b3382e';
    g.fillRect(27.5, DECK + 3, 6, 1.6);
  },
};

/** Bismarck: four twin turrets, two and two, one broad capped funnel, a curved bow. */
const BISMARCK: SideArt = {
  ax: 90,
  ay: under(DECK),
  draw(g) {
    const paint = '#858c8f';
    const upper = '#989ea1';
    turret(g, upper, 46, DECK, -1, 2);
    turret(g, upper, 62, DECK - 5, -1, 2);
    rect(g, upper, 104, 57, 46, 5);
    funnel(g, upper, 110, 13, 57, 39);
    turret(g, upper, 157, DECK - 5, 1, 2);
    turret(g, upper, 173, DECK, 1, 2);
    rect(g, upper, 130, 50, 16, 7);
    poly(g, upper, [133, 50, 133, 32, 142, 32, 143, 50]);
    disc(g, upper, 138, 29, 3.4);
    ink(g, 131, 29, 145, 29, 1.1);
    ink(g, 138, 25.5, 138, 16, 0.8);
    shipHull(g, paint, [26, DECK, 186, DECK, 204, DECK - 2, 214, DECK - 5], 9);
  },
};

/** Hood: long and low, the quarterdeck a step down, two upright funnels, a tripod mast with a spotting top. */
const HOOD: SideArt = {
  ax: 82,
  ay: under(DECK),
  draw(g) {
    const paint = '#787f84';
    const upper = '#8b9296';
    const low = DECK + 4;
    turret(g, upper, 38, low, -1, 2, 5.5);
    rect(g, upper, 47, DECK - 5, 12, 5 + 4);
    turret(g, upper, 53, DECK - 5, -1, 2, 5.5);
    rect(g, upper, 100, 57, 50, 5);
    funnel(g, upper, 104, 9, 57, 40);
    funnel(g, upper, 118, 9, 57, 40);
    turret(g, upper, 154, DECK - 5, 1, 2);
    turret(g, upper, 170, DECK, 1, 2);
    rect(g, upper, 131, 47, 12, 10);
    ink(g, 133, 47, 137, 27, 1.1);
    ink(g, 141, 47, 137, 27, 0.9);
    ink(g, 127, 57, 137, 27, 0.9);
    rect(g, upper, 132, 23, 10, 4.5, 1, 0.9);
    ink(g, 137, 23, 137, 13, 0.8);
    shipHull(g, paint, [26, low, 64, low, 66, DECK, 188, DECK, 215, DECK - 4], 6);
  },
};

/** Richelieu: both turrets forward, each of four guns, the funnel bent astern out of the after tower. */
const RICHELIEU: SideArt = {
  ax: 70,
  ay: under(DECK),
  draw(g) {
    const paint = '#959b9d';
    const upper = '#a8adaf';
    turret(g, upper, 40, DECK, -1, 3, 4.5);
    rect(g, upper, 92, 57, 40, 5);
    poly(g, upper, [100, 57, 100, 40, 94, 33, 86, 37, 92, 44, 92, 57]);
    poly(g, '#26282a', [94, 33, 86, 37, 87.5, 39, 95.5, 35], LINE * 0.7);
    turret(g, upper, 140, DECK - 5, 1, 4, 8);
    turret(g, upper, 162, DECK, 1, 4, 8);
    rect(g, upper, 112, 48, 16, 9);
    poly(g, upper, [115, 48, 116, 28, 124, 28, 126, 48]);
    for (const y of [33, 39]) rect(g, upper, 113, y, 14, 2.2, 0.6, 0.8);
    rect(g, upper, 114, 24.5, 12, 3.5, 1, 0.9);
    ink(g, 120, 24, 120, 13, 0.8);
    shipHull(g, paint, [26, DECK, 184, DECK, 214, DECK - 4], 8);
  },
};

/** Roma: a low stern, the after turret high on its barbette, a round tower of stacked drums, two capped funnels. */
const ROMA: SideArt = {
  ax: 82,
  ay: under(DECK),
  draw(g) {
    const paint = '#a0a5a5';
    const upper = '#b2b6b5';
    const low = DECK + 4;
    ink(g, 30, low, 36, low - 9, 1);
    turret(g, upper, 52, DECK - 8, -1, 3);
    rect(g, upper, 100, 57, 50, 5);
    funnel(g, upper, 103, 8, 57, 42, 1.5);
    funnel(g, upper, 117, 8, 57, 42, 1.5);
    turret(g, upper, 154, DECK - 5, 1, 3);
    turret(g, upper, 170, DECK, 1, 3);
    rect(g, upper, 131, 44, 12, 13, 2);
    rect(g, upper, 132.5, 36, 9, 8, 2);
    rect(g, upper, 130, 31.5, 14, 4.5, 2, 0.9);
    rect(g, upper, 133.5, 26, 7, 5.5, 2, 0.9);
    ink(g, 137, 26, 137, 15, 0.8);
    shipHull(g, paint, [26, low, 58, low, 60, DECK, 190, DECK, 214, DECK - 3], 5);
    g.fillStyle = '#c9c4b4';
    g.fillRect(198, DECK + 1.2, 9, 1.4);
    g.fillStyle = '#b3382e';
    g.fillRect(201, DECK + 1.2, 3, 1.4);
  },
};

const SIDES: Readonly<Record<HeroKind, SideArt>> = {
  hero_yamato: YAMATO,
  hero_o_i: O_I,
  hero_iowa: IOWA,
  hero_t28: T28,
  hero_sovetsky_soyuz: SOVETSKY_SOYUZ,
  hero_t42: T42,
  hero_bismarck: BISMARCK,
  hero_maus: MAUS,
  hero_hood: HOOD,
  hero_tog2: TOG2,
  hero_richelieu: RICHELIEU,
  hero_char2c: CHAR_2C,
  hero_roma: ROMA,
  hero_p100: P100,
};

/** Where the crew's ball has its middle in picture `kind`'s side view, in its units. */
export function sideAnchor(kind: number): readonly [number, number] {
  const a = SIDES[HERO_KINDS[kind]!];
  return [a.ax, a.ay];
}

/** Where picture `kind`'s main gun ends in its side view, units (ROADMAP R337); null for one with none (a ship). */
export function sideMuzzle(kind: number): readonly [number, number] | null {
  const g = SIDES[HERO_KINDS[kind]!].gun;
  return g ? [g.x1, g.y] : null;
}

/** Draws picture `kind` from the side into a box of SIDE_W × SIDE_H units at (x, y) of `g`, `px` canvas px a unit. */
export function paintHeroSide(g: G, kind: number, x: number, y: number, px: number): void {
  g.save();
  g.translate(x, y);
  g.scale(px, px);
  g.lineJoin = 'round';
  g.lineCap = 'butt';
  SIDES[HERO_KINDS[kind]!].draw(g);
  g.restore();
}

const sideBounds = new Map<number, readonly [number, number, number, number]>();

/**
 * What picture `kind` from the side covers of its box, in units: left, top, right, bottom (read once from its drawing;
 * the whole box where there is no document to draw on).
 */
export function heroSideBounds(kind: number): readonly [number, number, number, number] {
  let b = sideBounds.get(kind);
  if (b) return b;
  if (typeof document === 'undefined') return [0, 0, SIDE_W, SIDE_H];
  const c = document.createElement('canvas');
  [c.width, c.height] = [SIDE_W, SIDE_H];
  const g = c.getContext('2d', { willReadFrequently: true })!;
  paintHeroSide(g, kind, 0, 0, 1);
  const d = g.getImageData(0, 0, SIDE_W, SIDE_H).data;
  let [x0, y0, x1, y1] = [SIDE_W, SIDE_H, 0, 0];
  for (let y = 0; y < SIDE_H; y++)
    for (let x = 0; x < SIDE_W; x++)
      if (d[(y * SIDE_W + x) * 4 + 3]! > 40) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y + 1);
      }
  b = x1 > x0 ? [x0, y0, x1, y1] : [0, 0, SIDE_W, SIDE_H];
  sideBounds.set(kind, b);
  return b;
}

/** How wide picture `kind` is at a height of `h`, at most `most` (the small picture of a counter, ROADMAP R288c). */
export function heroIconWidth(kind: number, h: number, most: number): number {
  const [x0, y0, x1, y1] = heroSideBounds(kind);
  return Math.min(most, ((x1 - x0) * h) / (y1 - y0));
}

/**
 * Picture `kind` from the side, what it covers alone, as large as fits a box of `w` × `h` at (x, y): in its middle
 * across, standing on its floor; looking left with `right` false. Returns the px a unit it was drawn at.
 */
export function paintHeroIcon(g: G, kind: number, x: number, y: number, w: number, h: number, right = true): number {
  const [x0, y0, x1, y1] = heroSideBounds(kind);
  const px = Math.min(w / (x1 - x0), h / (y1 - y0));
  g.save();
  g.translate(x + w / 2, y + h);
  if (!right) g.scale(-1, 1);
  paintHeroSide(g, kind, (-(x0 + x1) / 2) * px, -y1 * px, px);
  g.restore();
  return px;
}

const sideCanvases = new Map<number, HTMLCanvasElement>();

/** Picture `kind` from the side on a canvas of its own (SIDE_W × SIDE_H units at SIDE_PX), drawn once. */
export function heroSideCanvas(kind: number): HTMLCanvasElement {
  let c = sideCanvases.get(kind);
  if (!c) {
    c = document.createElement('canvas');
    c.width = SIDE_W * SIDE_PX;
    c.height = SIDE_H * SIDE_PX;
    paintHeroSide(c.getContext('2d')!, kind, 0, 0, SIDE_PX);
    sideCanvases.set(kind, c);
  }
  return c;
}

// ---- from above (R288b): the classic look ----

/**
 * A picture from above, for the classic look (R288b): the vehicle faces +x about the middle of a box of TOP_W × TOP_H
 * units, a unit an atlas px of the other sprites (64 a sprite's side), so a hero's picture is drawn TOP_W / 64 of its
 * sprite's side wide. Drawn twice, as a ship's frame is (`atlas.ts`'s `splitShipTint`): once lit and once with every
 * tinted fill black; red is what the nation's tint colours (by the fill's `k`, 1 the full tint), green the marks and
 * the outline, drawn as they are.
 */
export const TOP_W = 128;
export const TOP_H = 48;
export const TOP_PX = 4;

/** A fill the nation's tint colours at strength `k` (0–1); black in the marks' pass. */
type Paint = (k: number) => string;

const MARK = '#3a3a3a';
const TOP_LINE = 3.2;
const TOP_INK = 'rgba(15,15,20,0.95)';

function topShape(g: G, fill: string, path: () => void, line = TOP_LINE): void {
  g.beginPath();
  path();
  g.lineWidth = line;
  g.strokeStyle = TOP_INK;
  g.stroke();
  g.fillStyle = fill;
  g.fill();
}

const topRect = (g: G, fill: string, x: number, y: number, w: number, h: number, r = 0, line = TOP_LINE): void => topShape(g, fill, () => g.roundRect(x, y, w, h, r), line);
const topDisc = (g: G, fill: string, x: number, y: number, r: number, line = TOP_LINE): void => topShape(g, fill, () => g.arc(x, y, r, 0, Math.PI * 2), line);

/** A tank's hull from above: `length` × `width` about the origin, its tracks `track` wide (with `inner`, a second pair inside them). */
function topHull(g: G, p: Paint, length: number, width: number, track: number, inner = false): void {
  const x0 = -length / 2;
  for (const y of inner ? [-width / 2, -width / 2 + track + 1.5, width / 2 - 2 * track - 1.5, width / 2 - track] : [-width / 2, width / 2 - track]) {
    topRect(g, p(0.49), x0, y, length, track, 2);
    g.beginPath();
    for (let x = x0 + 4; x < x0 + length - 2; x += 5) {
      g.moveTo(x, y + 1);
      g.lineTo(x, y + track - 1);
    }
    g.lineWidth = 1;
    g.strokeStyle = TOP_INK;
    g.stroke();
  }
  const side = inner ? 2 * track + 1.5 : track;
  topRect(g, p(1), x0 + 2, -width / 2 + side - 1, length - 4, width - 2 * side + 2, 3);
}

/** A gun from (x, y) to `muzzle` along +x, `calibre` thick, with or without a brake. */
function topGun(g: G, p: Paint, x: number, y: number, muzzle: number, calibre: number, brake = false): void {
  topShape(g, p(0.95), () => {
    g.rect(x, y - calibre / 2, muzzle - x, calibre);
    if (brake) g.rect(muzzle - 5, y - calibre / 2 - 1.5, 4, calibre + 3);
  }, 2.4);
}

/** A small turret at (x, y) of radius `r`, its gun `gun` long toward `dir` (radians). */
function topSmallTurret(g: G, p: Paint, x: number, y: number, r: number, gun: number, dir = 0): void {
  g.save();
  g.translate(x, y);
  g.rotate(dir);
  topGun(g, p, r - 1.5, 0, r + gun, 2);
  topDisc(g, p(0.95), 0, 0, r, 2.4);
  g.restore();
}

/** A hatch: a small disc of the deck's shade. */
const hatch = (g: G, p: Paint, x: number, y: number, r = 2.6): void => topDisc(g, p(0.7), x, y, r, 1.3);

/** The engine deck's grille: a panel of the deck's shade with slats. */
function grille(g: G, p: Paint, x: number, y: number, w: number, h: number): void {
  g.fillStyle = p(0.7);
  g.fillRect(x, y, w, h);
  g.lineWidth = 1;
  g.strokeStyle = TOP_INK;
  g.strokeRect(x, y, w, h);
  g.beginPath();
  for (let i = x + 3; i < x + w - 1; i += 3) {
    g.moveTo(i, y + 1);
    g.lineTo(i, y + h - 1);
  }
  g.stroke();
}

interface TopArt {
  /** The hull, and whatever does not turn. */
  hull(g: G, p: Paint): void;
  /** Its main turret about its ring at the origin, the gun toward +x; none: nothing turns. */
  turret?(g: G, p: Paint): void;
  /** The ring's place in the hull's picture, from its middle. */
  ring?: readonly [number, number];
  /**
   * Its main gun (ROADMAP R337): from `from` to its muzzle along +x at `y`, `calibre` thick; in the turret's picture
   * where it has one, else in the hull's. The painter draws it from here and a shot's flash leaves its muzzle
   * (`topMuzzle`). None: a ship's (its shots leave its sprite's place).
   */
  gun?: TopGunAt;
}

/** A main gun of a picture from above (`TopArt.gun`). */
interface TopGunAt {
  from: number;
  y: number;
  muzzle: number;
  calibre: number;
  brake?: boolean;
}

/** Draws picture `a`'s main gun (`TopArt.gun`). */
function mainGun(g: G, p: Paint, a: TopGunAt): void {
  topGun(g, p, a.from, a.y, a.muzzle, a.calibre, a.brake);
}

const TOP_MAUS: TopArt = {
  ring: [-9, 0],
  // The 128 mm; the 75 mm beside it does not fire a shot of its own.
  gun: { from: 16, y: -1, muzzle: 62, calibre: 5 },
  hull(g, p) {
    topHull(g, p, 72, 38, 9);
    grille(g, p, -33, -9, 9, 18);
    g.lineWidth = 1.6;
    g.strokeStyle = TOP_INK;
    g.beginPath();
    g.moveTo(27, -9);
    g.lineTo(27, 9);
    g.stroke();
  },
  turret(g, p) {
    topGun(g, p, 16, 5.5, 34, 3);
    mainGun(g, p, TOP_MAUS.gun!);
    topShape(g, p(0.95), () => {
      g.moveTo(-17, -13);
      g.lineTo(10, -13);
      g.quadraticCurveTo(20, 0, 10, 13);
      g.lineTo(-17, 13);
      g.closePath();
    });
    hatch(g, p, -8, -6);
    hatch(g, p, -8, 6);
  },
};

const TOP_O_I: TopArt = {
  ring: [0, 0],
  gun: { from: 9, y: 0, muzzle: 34, calibre: 7.5 },
  hull(g, p) {
    topHull(g, p, 72, 40, 9);
    grille(g, p, -22, -9, 8, 18);
    topSmallTurret(g, p, -30, 0, 5, 6, Math.PI);
    topSmallTurret(g, p, 27, -8, 5, 7);
    topSmallTurret(g, p, 27, 8, 5, 7);
  },
  turret(g, p) {
    mainGun(g, p, TOP_O_I.gun!);
    topShape(g, p(0.95), () => g.roundRect(-13, -11.5, 25, 23, 5));
    hatch(g, p, -5, -5);
  },
};

const TOP_T28: TopArt = {
  // In the hull's front: a casemate's gun, no turret.
  gun: { from: 30, y: 0, muzzle: 63, calibre: 4.2, brake: true },
  hull(g, p) {
    topHull(g, p, 70, 44, 6.5, true);
    mainGun(g, p, TOP_T28.gun!);
    topShape(g, p(1), () => {
      g.moveTo(-31, -8.5);
      g.lineTo(22, -8.5);
      g.quadraticCurveTo(37, 0, 22, 8.5);
      g.lineTo(-31, 8.5);
      g.closePath();
    });
    topDisc(g, p(0.8), 29, 0, 4.5, 2);
    grille(g, p, -28, -5, 10, 10);
    hatch(g, p, 4, -4, 3);
    hatch(g, p, 4, 4.5, 2.2);
  },
};

const TOP_T42: TopArt = {
  ring: [0, 0],
  gun: { from: 9, y: 0, muzzle: 46, calibre: 4.5 },
  hull(g, p) {
    topHull(g, p, 76, 36, 8);
    grille(g, p, -35, -8, 7, 16);
    topSmallTurret(g, p, -24, 4, 5.5, 5, Math.PI);
    topSmallTurret(g, p, 25, -4, 6, 9);
    hatch(g, p, 28, 7.5, 2);
  },
  turret(g, p) {
    mainGun(g, p, TOP_T42.gun!);
    topShape(g, p(0.95), () => g.ellipse(-1, 0, 12.5, 10.5, 0, 0, Math.PI * 2));
    hatch(g, p, -5, -4);
    // Its star, a mark (no colour of its own from above: the marks are grey).
    g.fillStyle = MARK;
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 4 * Math.PI) / 5;
      g.lineTo(-3 + 3 * Math.cos(a), 4.5 + 3 * Math.sin(a));
    }
    g.fill();
  },
};

const TOP_TOG2: TopArt = {
  ring: [14, 0],
  gun: { from: 9, y: 0, muzzle: 52, calibre: 3.6, brake: true },
  hull(g, p) {
    topHull(g, p, 86, 30, 7.5);
    grille(g, p, -38, -6, 14, 12);
    g.lineWidth = 1.4;
    g.strokeStyle = TOP_INK;
    g.strokeRect(-12, -6, 10, 12);
  },
  turret(g, p) {
    mainGun(g, p, TOP_TOG2.gun!);
    topShape(g, p(0.95), () => {
      g.moveTo(-14, -8);
      g.lineTo(8, -9.5);
      g.lineTo(12, -4);
      g.lineTo(12, 4);
      g.lineTo(8, 9.5);
      g.lineTo(-14, 8);
      g.closePath();
    });
    hatch(g, p, -5, -3.5);
  },
};

const TOP_CHAR2C: TopArt = {
  ring: [22, 0],
  gun: { from: 7, y: 0, muzzle: 30, calibre: 4 },
  hull(g, p) {
    topHull(g, p, 88, 30, 7.5);
    topRect(g, p(0.85), -20, -7, 26, 14, 2, 2);
    grille(g, p, -16, -5, 16, 10);
    topSmallTurret(g, p, -33, 0, 5.5, 5, Math.PI);
    // Its colours: patches the tint darkens.
    g.fillStyle = p(0.72);
    for (const [x, y, rx, ry] of [[8, 5, 6, 2.5], [-27, -5.5, 4, 1.8], [35, -4.5, 4, 2]] as const) {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0.4, 0, Math.PI * 2);
      g.fill();
    }
  },
  turret(g, p) {
    mainGun(g, p, TOP_CHAR2C.gun!);
    topDisc(g, p(0.95), 0, 0, 9.5);
    topDisc(g, p(0.7), -2, 0, 3.6, 1.4);
  },
};

const TOP_P100: TopArt = {
  ring: [3, 0],
  gun: { from: 8, y: 0, muzzle: 44, calibre: 4.2 },
  hull(g, p) {
    topHull(g, p, 68, 36, 8.5);
    grille(g, p, -31, -8, 9, 16);
    topShape(g, p(0.9), () => {
      g.moveTo(-18, -12);
      g.lineTo(16, -12);
      g.lineTo(22, -7);
      g.lineTo(22, 7);
      g.lineTo(16, 12);
      g.lineTo(-18, 12);
      g.closePath();
    }, 2);
    g.fillStyle = TOP_INK;
    for (let x = -15; x <= 15; x += 6) {
      for (const y of [-10, 10]) {
        g.beginPath();
        g.arc(x, y, 0.8, 0, Math.PI * 2);
        g.fill();
      }
    }
  },
  turret(g, p) {
    mainGun(g, p, TOP_P100.gun!);
    topShape(g, p(0.95), () => {
      g.moveTo(-10, -8);
      g.lineTo(5, -9);
      g.lineTo(11, -4);
      g.lineTo(11, 4);
      g.lineTo(5, 9);
      g.lineTo(-10, 8);
      g.closePath();
    });
    hatch(g, p, -4, -3.5);
  },
};

/** A ship's hull from above: from `stern` to `bow`, `beam` to either side, widest `mid` of the way forward; `square`: a cut-off stern. */
function topShipHull(g: G, p: Paint, stern: number, bow: number, beam: number, mid = 0.45, square = false): void {
  const m = stern + (bow - stern) * mid;
  topShape(g, p(1), () => {
    g.moveTo(bow, 0);
    g.quadraticCurveTo(m + (bow - m) * 0.45, -beam, m, -beam);
    if (square) {
      g.lineTo(stern + 3, -beam * 0.8);
      g.lineTo(stern, -beam * 0.6);
      g.lineTo(stern, beam * 0.6);
      g.lineTo(stern + 3, beam * 0.8);
    } else {
      g.quadraticCurveTo(stern + 1, -beam * 0.92, stern, -beam * 0.4);
      g.lineTo(stern, beam * 0.4);
      g.quadraticCurveTo(stern + 1, beam * 0.92, m, beam);
    }
    if (square) g.lineTo(m, beam);
    g.quadraticCurveTo(m + (bow - m) * 0.45, beam, bow, 0);
    g.closePath();
  });
}

/** A main turret at `x` on the centre line: a gunhouse of radius `r`, `guns` barrels `gun` long toward `dir`. */
function topShipTurret(g: G, x: number, r: number, guns: number, gun: number, dir: number): void {
  g.strokeStyle = MARK;
  g.lineWidth = guns >= 4 ? 1.2 : 1.5;
  const gap = guns >= 4 ? 2.1 : guns === 3 ? 2.6 : 3.2;
  g.beginPath();
  for (let k = 0; k < guns; k++) {
    const y = (k - (guns - 1) / 2) * gap;
    g.moveTo(x, y);
    g.lineTo(x + dir * (r + gun), y);
  }
  g.stroke();
  g.fillStyle = MARK;
  g.beginPath();
  g.roundRect(x - r, -r, 2 * r, 2 * r, r * 0.45);
  g.fill();
}

/** The superstructure: a dark block; a funnel: a black oval. */
function topBlock(g: G, x0: number, x1: number, half: number): void {
  g.fillStyle = MARK;
  g.beginPath();
  g.roundRect(x0, -half, x1 - x0, 2 * half, 1.5);
  g.fill();
}
function topFunnel(g: G, x: number, rx: number, ry: number): void {
  g.fillStyle = '#111111';
  g.beginPath();
  g.ellipse(x, 0, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 0.8;
  g.strokeStyle = '#6a6a6a';
  g.stroke();
}
/** Secondary guns: small dark discs at `xs`, `y` to either side. */
function topSecondaries(g: G, xs: readonly number[], y: number): void {
  g.fillStyle = MARK;
  for (const x of xs) {
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(x, s * y, 1.5, 0, Math.PI * 2);
      g.fill();
    }
  }
}

const TOP_YAMATO: TopArt = {
  hull(g, p) {
    topShipHull(g, p, -50, 54, 10.5, 0.4);
    topBlock(g, -14, 12, 4.6);
    topSecondaries(g, [-10, -3, 4], 6.6);
    topShipTurret(g, 28, 5, 3, 9, 1);
    topShipTurret(g, 17, 5, 3, 8, 1);
    topShipTurret(g, -26, 5, 3, 9, -1);
    topFunnel(g, -3, 3.6, 2.6);
    topDisc(g, MARK, 7, 0, 3.4, 0);
    // The aircraft deck astern.
    g.strokeStyle = MARK;
    g.lineWidth = 1.2;
    g.strokeRect(-46, -3.5, 9, 7);
  },
};

const TOP_IOWA: TopArt = {
  hull(g, p) {
    topShipHull(g, p, -50, 58, 8, 0.36);
    topBlock(g, -16, 12, 4);
    topSecondaries(g, [-12, -6, 0, 6], 5.8);
    topShipTurret(g, 27, 4.6, 3, 9, 1);
    topShipTurret(g, 17, 4.6, 3, 8, 1);
    topShipTurret(g, -27, 4.6, 3, 9, -1);
    topFunnel(g, 3, 2.6, 2.3);
    topFunnel(g, -8, 2.6, 2.3);
  },
};

const TOP_SOVETSKY_SOYUZ: TopArt = {
  hull(g, p) {
    // A cut-off stern, a long block of superstructure with six twin secondary turrets along its sides.
    topShipHull(g, p, -54, 50, 8.4, 0.52, true);
    topBlock(g, -24, 10, 3.6);
    g.fillStyle = MARK;
    for (const x of [-18, -7, 4]) {
      for (const y of [-6.2, 6.2]) {
        g.beginPath();
        g.roundRect(x - 2.8, y - 1.9, 5.6, 3.8, 1.2);
        g.fill();
      }
    }
    topShipTurret(g, 26, 4.8, 3, 8.5, 1);
    topShipTurret(g, 15.5, 4.8, 3, 8, 1);
    topShipTurret(g, -36, 4.8, 3, 8.5, -1);
    topFunnel(g, -4, 2.4, 2.4);
    topFunnel(g, -13, 2.4, 2.4);
    topDisc(g, '#111111', 5, 0, 2.4, 0);
  },
};

const TOP_BISMARCK: TopArt = {
  hull(g, p) {
    topShipHull(g, p, -50, 52, 9, 0.46);
    topBlock(g, -12, 12, 4.6);
    topSecondaries(g, [-8, 0, 8], 6.6);
    topShipTurret(g, 30, 4.4, 2, 8, 1);
    topShipTurret(g, 20, 4.4, 2, 7.5, 1);
    topShipTurret(g, -20, 4.4, 2, 7.5, -1);
    topShipTurret(g, -30, 4.4, 2, 8, -1);
    topFunnel(g, -1, 4, 2.9);
  },
};

const TOP_HOOD: TopArt = {
  hull(g, p) {
    topShipHull(g, p, -54, 56, 7.6, 0.45);
    topBlock(g, -12, 14, 3.8);
    topSecondaries(g, [-8, -2, 4], 5.6);
    topShipTurret(g, 31, 4.2, 2, 8, 1);
    topShipTurret(g, 21.5, 4.2, 2, 7.5, 1);
    topShipTurret(g, -22, 4.2, 2, 7.5, -1);
    topShipTurret(g, -32, 4.2, 2, 8, -1);
    topFunnel(g, 4, 2.9, 2.4);
    topFunnel(g, -5, 2.9, 2.4);
  },
};

const TOP_RICHELIEU: TopArt = {
  hull(g, p) {
    topShipHull(g, p, -48, 52, 9.2, 0.44);
    topBlock(g, -18, 4, 4.6);
    topShipTurret(g, 27, 5.6, 4, 8.5, 1);
    topShipTurret(g, 13.5, 5.6, 4, 8, 1);
    // Three small turrets astern, one on the line and one to either side, in place of an after main turret.
    g.fillStyle = MARK;
    for (const [x, y] of [[-30, 0], [-24, -5.6], [-24, 5.6]] as const) {
      g.beginPath();
      g.roundRect(x - 2.6, y - 2.2, 5.2, 4.4, 1.2);
      g.fill();
    }
    topFunnel(g, -10, 3.4, 2.6);
    g.strokeStyle = MARK;
    g.lineWidth = 1.2;
    g.strokeRect(-45, -3, 9, 6);
  },
};

const TOP_ROMA: TopArt = {
  hull(g, p) {
    topShipHull(g, p, -48, 54, 8.6, 0.44);
    topBlock(g, -13, 12, 4.2);
    // Its triple secondary turrets at the corners of the superstructure.
    g.fillStyle = MARK;
    for (const [x, y] of [[-17, -5.6], [-17, 5.6], [14, -5.6], [14, 5.6]] as const) {
      g.beginPath();
      g.roundRect(x - 2.4, y - 2, 4.8, 4, 1.2);
      g.fill();
    }
    topShipTurret(g, 30, 4.6, 3, 8.5, 1);
    topShipTurret(g, 20, 4.6, 3, 8, 1);
    topShipTurret(g, -27, 4.6, 3, 8.5, -1);
    topFunnel(g, 2, 2.6, 2.3);
    topFunnel(g, -6, 2.6, 2.3);
    // The bow's stripes (a recognition mark of its navy; red and white, here dark and light: the marks are grey).
    g.save();
    g.beginPath();
    g.moveTo(54, 0);
    g.quadraticCurveTo(46, -5, 40, -6.4);
    g.lineTo(40, 6.4);
    g.quadraticCurveTo(46, 5, 54, 0);
    g.clip();
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 === 0 ? '#5a5a5a' : '#e6e6e6';
      g.beginPath();
      g.moveTo(40 + i * 2.6, -8);
      g.lineTo(42.6 + i * 2.6, -8);
      g.lineTo(46.6 + i * 2.6, 8);
      g.lineTo(44 + i * 2.6, 8);
      g.closePath();
      g.fill();
    }
    g.restore();
  },
};

const TOPS: Readonly<Record<HeroKind, TopArt>> = {
  hero_yamato: TOP_YAMATO,
  hero_o_i: TOP_O_I,
  hero_iowa: TOP_IOWA,
  hero_t28: TOP_T28,
  hero_sovetsky_soyuz: TOP_SOVETSKY_SOYUZ,
  hero_t42: TOP_T42,
  hero_bismarck: TOP_BISMARCK,
  hero_maus: TOP_MAUS,
  hero_hood: TOP_HOOD,
  hero_tog2: TOP_TOG2,
  hero_richelieu: TOP_RICHELIEU,
  hero_char2c: TOP_CHAR2C,
  hero_roma: TOP_ROMA,
  hero_p100: TOP_P100,
};

/** Where picture `kind`'s main turret has its ring, units from the picture's middle; null for one with no turret that turns. */
export function topRing(kind: number): readonly [number, number] | null {
  const a = TOPS[HERO_KINDS[kind]!];
  return a.turret ? (a.ring ?? [0, 0]) : null;
}

/**
 * Where picture `kind`'s main gun ends (ROADMAP R337), units: in its turret's picture from the ring where it has a
 * turret (`turret` true), else in the hull's from its middle; null for a picture with no main gun (a ship).
 */
export function topMuzzle(kind: number): { at: readonly [number, number]; turret: boolean } | null {
  const a = TOPS[HERO_KINDS[kind]!];
  return a.gun ? { at: [a.gun.muzzle, a.gun.y], turret: a.turret !== undefined } : null;
}

const topCanvases = new Map<string, HTMLCanvasElement>();

/**
 * Picture `kind` from above on a canvas of its own (TOP_W × TOP_H units at TOP_PX), drawn once: its hull, or with
 * `turret` its main turret alone, the ring at the canvas's middle. Red is what the tint colours and green the marks
 * (see `TOP_W`): not a picture to show as it is.
 */
export function heroTopCanvas(kind: number, turret: boolean): HTMLCanvasElement {
  const key = `${kind}${turret ? 't' : 'h'}`;
  const had = topCanvases.get(key);
  if (had) return had;
  const art = TOPS[HERO_KINDS[kind]!];
  const [w, h] = [TOP_W * TOP_PX, TOP_H * TOP_PX];
  const pass = (p: Paint): CanvasRenderingContext2D => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.translate(w / 2, h / 2);
    g.scale(TOP_PX, TOP_PX);
    g.lineJoin = 'round';
    if (turret) art.turret?.(g, p);
    else art.hull(g, p);
    return g;
  };
  const grey = (k: number): string => {
    const v = Math.round(255 * k);
    return `rgb(${v},${v},${v})`;
  };
  const lit = pass(grey);
  const marks = pass(() => '#000000').getImageData(0, 0, w, h).data;
  const img = lit.getImageData(0, 0, w, h);
  const px = img.data;
  for (let k = 0; k < px.length; k += 4) {
    const all = (px[k]! + px[k + 1]! + px[k + 2]!) / 3;
    const mark = (marks[k]! + marks[k + 1]! + marks[k + 2]!) / 3;
    px[k] = Math.max(0, Math.round(all - mark));
    px[k + 1] = Math.round(mark);
    px[k + 2] = Math.round(mark);
  }
  const out = lit.canvas;
  lit.putImageData(img, 0, 0);
  topCanvases.set(key, out);
  return out;
}
