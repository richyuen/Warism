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
  draw(g: G): void;
}

/** The ball's middle for a roof (or deck) at `y`: the cut is the roof's line. */
const under = (roof: number): number => roof - SIDE_CUT * SIDE_BALL_R;

// ---- the land heroes ----

/** Maus: a slab of a hull behind skirts, a huge turret set back, a long gun with a short one beside it. */
const MAUS: SideArt = {
  ax: 98,
  ay: under(29),
  draw(g) {
    const paint = '#b3a06c';
    const shade = '#8f7f55';
    track(g, 64, 176, 64, 10, 2.5);
    poly(g, paint, [62, 50, 160, 48, 178, 58, 176, 68, 64, 68, 62, 60]);
    for (const x of [92, 122, 150]) ink(g, x, 60, x, 68);
    ink(g, 64, 60, 176, 60);
    barrel(g, shade, 136, 45.5, 162, 45.5, 1.2);
    barrel(g, shade, 136, 39.5, 208, 39.5, 1.9);
    poly(g, paint, [70, 48, 70, 33, 74, 29, 118, 29, 130, 36, 134, 48]);
    poly(g, shade, [128, 35, 138, 37, 138, 48, 130, 48]);
    ink(g, 84, 29, 84, 48, 0.6);
  },
};

/** O-I: a tall hull, a short thick gun in the middle turret, two small turrets on the bow and one astern. */
const O_I: SideArt = {
  ax: 114,
  ay: under(28),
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
    barrel(g, shade, 136, 38, 174, 38, 2.7);
    poly(g, paint, [92, 46, 92, 32, 96, 28, 132, 28, 138, 34, 138, 46]);
    rivets(g, 96, 134, 43, 7);
  },
};

/** T28: no turret at all, low and long, a rounded cast bow with a very long gun out of it, double tracks under skirts. */
const T28: SideArt = {
  ax: 104,
  ay: under(46),
  draw(g) {
    const paint = '#5c673f';
    const shade = '#454e2f';
    track(g, 60, 172, 60, 8, 3);
    barrel(g, shade, 172, 54, 232, 54, 1.7, true);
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
    barrel(g, shade, 138, 37, 192, 37, 1.9);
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
    barrel(g, shade, 150, 35, 210, 35, 1.5, true);
    poly(g, paint, [112, 41, 108, 30, 112, 27, 146, 27, 152, 33, 152, 41]);
  },
};

/** Char 2C: a land ship of 1921, tracks round its whole side, a turret on the bow and a small one astern, in three colours. */
const CHAR_2C: SideArt = {
  ax: 155,
  ay: under(27),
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
    barrel(g, STEEL, 168, 34, 198, 34, 1.6);
    poly(g, paint, [140, 40, 140, 31, 144, 27, 166, 27, 170, 31, 170, 40]);
  },
};

/** P.100 Ercole: a riveted hull on four leaf-sprung bogies, a casemate with a turret on it, sand with green. */
const P100: SideArt = {
  ax: 120,
  ay: under(27),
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
    barrel(g, shade, 140, 34, 194, 34, 1.7);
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
