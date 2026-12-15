/**
 * The diorama's country, made in the page (ADR-1268): from a kind of country and a seed, the ground of a field sixty
 * across and forty deep and the land about it, what is painted on it, the ground's kinds (the game's terrain classes),
 * its trees, and where the things Blender made stand on it (houses, a church, a mill, bridges, rocks). Nothing of it
 * is authored: a seed sets out the river's bends or the ridge's passes, the hills, woods, marsh, ponds and fields.
 * Five kinds (ADR-1272): the river's valley, the ridge, a forest, a mountain pass, a city.
 *
 * A field is fair: it is the same turned half about its middle, to the last lump and the last tree. Half of it is
 * worked out and the other half is that half turned about, so the two are alike to the bit. One side's village has
 * the church and the other's the mill, in a walled yard of the church's ground.
 *
 * x runs east and z south (the battle's y), the field's middle at 0, 0, the water at height 0. Pure: no page.
 */
import { makeLand, stream, type Bridge, type Land, type Point, type Solid } from './land';
import { Terrain } from './rules';

export type MapKind = 'meadow' | 'ridge' | 'forest' | 'pass' | 'city' | 'desert' | 'tundra' | 'marsh' | 'coast';
export const MAP_KINDS: readonly MapKind[] = ['meadow', 'ridge', 'forest', 'pass', 'city', 'desert', 'tundra', 'marsh'];
/**
 * The set pieces (ADR-1275): countries that are not the same for both sides, so not among the kinds a seed picks
 * or a fair fight is measured on. The coast: the sea at one side's back, which is the side that lands.
 */
export const SET_PIECES: readonly MapKind[] = ['coast'];
const SET_SEED: Partial<Record<MapKind, number>> = { coast: 8 };
/** Every kind, the fair ones first. */
export const ALL_KINDS: readonly MapKind[] = [...MAP_KINDS, ...SET_PIECES];
/** An edge of the field: the west is side 0's back, the east side 1's, the north and south the flanks. */
export type Edge = 'west' | 'east' | 'north' | 'south';
export const EDGES: readonly Edge[] = ['west', 'east', 'north', 'south'];
/**
 * What a place of the game's map makes of a kind's field (ADR-1290): the sea along an edge of it (a shore with no
 * landing: nobody's barges), and woods and hills more than the kind's own, for the country about the place.
 */
export interface Ground {
  shore?: Edge;
  woods?: number;
  hills?: number;
  /** The shore is one a side landed on: its barges lie there (ADR-1291). */
  barges?: boolean;
}
const groundKey = (g: Ground | undefined): string => (g && (g.shore || g.woods || g.hills) ? `:${g.shore ?? ''}${g.barges ? '+' : ''}:${g.woods ?? 0}:${g.hills ?? 0}` : '');

/** A country's climate: its ground's colours, the snow that lies on it, its weather (`nature.ts`, ADR-1274). */
export type Climate = 'temperate' | 'dry' | 'cold';

/**
 * What a kind of country is made of (ADR-1272): a river through its middle or a crest along it (how high, how wide,
 * how low and how wide its two passes), a forest over the whole field or a city across its middle, and how many
 * hills, woods and rocks the draws are asked for. The first two are as ADR-1268 made them, to the bit.
 */
interface Shape {
  river: boolean;
  crest: number;
  crestWide: number;
  passDip: number;
  passWide: number;
  forest: boolean;
  city: boolean;
  hills: number;
  woods: number;
  rocks: number;
  /** Every tree of its woods a pine. */
  pines: boolean;
  /** Ground above this height is the game's mountains, whatever its slope: bare, with crags this high on the crest. */
  alpine: number;
  crags: number;
  /** Ground above this height is cliff: no one goes there (the diorama's own; the game lets all on its mountains). */
  cliff: number;
  /** Its open ground, where it is not the game's grassland (desert, tundra), and its climate. */
  base: number;
  climate: Climate;
  /** Marshes and ponds asked of the draws, and how many times as wide a marsh is; the forest that frames the field. */
  marshes: number;
  marshBig: number;
  ponds: number;
  framed: boolean;
  /** Its lone trees are palms, by the water and the houses alone. */
  palms: boolean;
  /** The sea lies along its western edge (its eastern, turned): a beach, and nothing built or grown past it. */
  sea: boolean;
}
const OPEN: Shape = { river: false, crest: 0, crestWide: 3.4, passDip: 0.84, passWide: 2.6, forest: false, city: false, hills: 4, woods: 8, rocks: 14, pines: false, alpine: Infinity, crags: 0, cliff: Infinity, base: Terrain.grassland, climate: 'temperate', marshes: 2, marshBig: 1, ponds: 2, framed: true, palms: false, sea: false };
const SHAPES: Readonly<Record<MapKind, Shape>> = {
  meadow: { ...OPEN, river: true, ponds: 1 },
  ridge: { ...OPEN, crest: 1.8 },
  // Woodland from edge to edge, two roads through it, clearings.
  forest: { ...OPEN, forest: true, hills: 5, woods: 0 },
  // A mountain wall with two narrow passes: its foot is the game's mountains, slow for men and all but shut to
  // tanks, and its crags are cliff, shut to all: the way to the other side is a pass.
  pass: { ...OPEN, crest: 5.4, crestWide: 4.4, passDip: 0.94, passWide: 2.6, hills: 3, woods: 5, rocks: 30, pines: true, alpine: 1.9, crags: 1.5, cliff: 3 },
  // A city across the middle of the field: streets between its houses, each side's half of it the other's turned about.
  city: { ...OPEN, city: true },
  // Sand and scrub: dunes, rocks, a pool with palms about it, no wood on the field or about it.
  desert: { ...OPEN, hills: 7, woods: 0, rocks: 26, marshes: 0, ponds: 1, base: Terrain.desert, climate: 'dry', framed: false, palms: true },
  // A heath under snow: a low ridge, a few firs, bog in the hollows.
  tundra: { ...OPEN, crest: 1.1, hills: 3, woods: 3, rocks: 20, marshes: 4, marshBig: 1.5, pines: true, base: Terrain.tundra, climate: 'cold' },
  // Fen: wide marshes and pools over the field, the two roads the dry way through it.
  // A shore: the sea at the west's back, a beach, low dunes and a few woods inland.
  coast: { ...OPEN, hills: 3, woods: 3, rocks: 10, marshes: 1, ponds: 0, sea: true },
  marsh: { ...OPEN, hills: 2, woods: 4, rocks: 6, marshes: 30, marshBig: 2.7, ponds: 5 },
};
/** The city: its houses stand on a lattice so far apart, out to so far from the middle and so far north and south. */
const CITY_X = 2.6;
const CITY_Z = 2.4;
const CITY_COLS = 4;
const CITY_ROWS = 12;
const CITY_HALF: readonly [number, number] = [CITY_X * CITY_COLS + 1.2, (CITY_Z * CITY_ROWS) / 2 + 1.4];

/** The field: across and deep. The grid's cell; how far past the field the grid runs fine, and the land runs. */
export const FIELD_W = 60;
export const FIELD_D = 40;
const CELL = 0.25;
const MARGIN = 4;
const FAR = 150;
const STEP_GROWS = 1.22;
const STEP_MAX = 6;
/** Under this much water a ball wades; under more it cannot go. */
const WADE = 0.14;
/** The bridge, as Blender builds it (`build_assets.py`): half its length, half its deck as it is walked, its ends' height, its rise. */
const BRIDGE_HALF = 2;
const BRIDGE_WALK = 0.6;
const BRIDGE_ENDS = 0.3;
const BRIDGE_HUMP = 0.3;
/** A cottage and a church's ground, as Blender builds them: along, across, and (the church) how far about it is kept. */
const HOUSE: readonly [number, number] = [0.95, 0.72];
const HOUSE_PAD = 0.26;
const CHURCH_GROUND: readonly [number, number, number] = [1.65, 0.72, 0.26];
/** Where the bridges or the passes are, north and south of the middle; a side forms up this far from its edge. */
const CROSS_Z = 9;
const DEPLOY_IN = 8;
const TREES = ['oak', 'pine', 'birch', 'bush', 'palm'] as const;
const HOUSES = ['house-red', 'house-dark', 'house-thatch'] as const;
/** A city's houses: of two storeys and three on a cottage's ground, a cottage among them. */
const TOWN_HOUSES = ['town-red', 'town-slate', 'town-red', 'town-slate', 'house-dark'] as const;

export type PropModel = (typeof HOUSES)[number] | 'town-red' | 'town-slate' | 'church' | 'mill' | 'bridge' | 'rock' | 'stook' | 'barge';

/** A thing that stands on the land: which, where (y: the ground's height), turned how (radians about the upright, as the page turns), how big. */
export interface Prop {
  model: PropModel;
  x: number;
  y: number;
  z: number;
  turn: number;
  scale: number;
}

export interface Country {
  land: Land;
  /** The lines of the ground's mesh, fine over the field and wider past it, and a height and four weights of paint (bare earth, crop, woodland floor, wet) at each crossing, row by row from the north. */
  xs: Float64Array;
  zs: Float64Array;
  heights: Float32Array;
  paint: Float32Array;
  props: Prop[];
  climate: Climate;
}

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const rad = (deg: number): number => (deg * Math.PI) / 180;

/** Gradient noise in two dimensions (Perlin's), the same for the same seed. */
class Noise {
  private readonly perm = new Uint8Array(512);
  private readonly gx = new Float64Array(256);
  private readonly gy = new Float64Array(256);

  constructor(seed: number) {
    const next = stream(seed);
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [p[i], p[j]] = [p[j]!, p[i]!];
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255]!;
    for (let i = 0; i < 256; i++) {
      const a = next() * Math.PI * 2;
      this.gx[i] = Math.cos(a);
      this.gy[i] = Math.sin(a);
    }
  }

  at(x: number, y: number): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const corner = (ix: number, iy: number, dx: number, dy: number): number => {
      const h = this.perm[this.perm[ix & 255]! + (iy & 255)]!;
      return this.gx[h]! * dx + this.gy[h]! * dy;
    };
    const a = corner(xi, yi, xf, yf);
    const b = corner(xi + 1, yi, xf - 1, yf);
    const c = corner(xi, yi + 1, xf, yf - 1);
    const d = corner(xi + 1, yi + 1, xf - 1, yf - 1);
    const top = a + (b - a) * u;
    return (top + (c + (d - c) * u - top) * v) * 1.5;
  }

  private fbm(x: number, y: number, octaves: number): number {
    let total = 0;
    let amp = 1;
    let norm = 0;
    let f = 1;
    for (let o = 0; o < octaves; o++) {
      total += amp * this.at(x * f + o * 17.3, y * f + o * 31.7);
      norm += amp;
      amp *= 0.5;
      f *= 2;
    }
    return total / norm;
  }

  /** Noise at the scale `f`, the same at a place and at that place turned half about the middle. */
  even(x: number, y: number, f: number, octaves = 1, ox = 0, oy = 0): number {
    const raw = (u: number, v: number): number => (octaves > 1 ? this.fbm(u, v, octaves) : this.at(u, v));
    return (raw(x * f + ox, y * f + oy) + raw(-x * f + ox, -y * f + oy)) * 0.7071;
  }
}

interface Building {
  model: PropModel;
  x: number;
  z: number;
  /** Degrees, as Blender turns it. */
  turn: number;
  /** The level its ground is made, and how far about it: all of it within `inner`, none past `outer`. */
  level: number;
  inner: number;
  outer: number;
  /** Its footprint, where nothing stands: along, across, and how far about it. */
  size: readonly [number, number, number];
}

interface Fig {
  h: number;
  s: number;
  dirt: number;
  crop: number;
  wood: number;
  wet: number;
  nearest: number;
  past: number;
  out: number;
}

/** A kind of country set out by a seed: every figure of a place. */
class Layout {
  readonly river: boolean;
  readonly shape: Shape;
  /** The draws' root: the first two kinds' as ADR-1268 had it. */
  readonly base: number;
  private readonly clearings: (readonly [number, number, number])[] = [];
  private readonly n: Noise[];
  private readonly bend: number;
  private readonly fords: number[];
  /** Where a road crosses the middle: a bridge's middle, or a pass. */
  readonly crossings: Point[];
  private readonly hills: (readonly [number, number, number, number])[] = [];
  private readonly woods: (readonly [number, number, number])[] = [];
  private readonly marsh: (readonly [number, number, number])[] = [];
  private readonly ponds: (readonly [number, number, number])[] = [];
  readonly crops: (readonly [number, number, number, number, number])[] = [];
  readonly rocks: (readonly [number, number, number])[] = [];
  readonly buildings: Building[] = [];
  readonly town: Point;
  readonly deploy: Point = { x: -FIELD_W / 2 + DEPLOY_IN, y: 0 };

  constructor(readonly kind: MapKind, seed: number, more: Ground = {}) {
    const own = SHAPES[kind];
    // The country about the place: more hills, and more woods where the kind has woods of its own to draw.
    const shape: Shape = more.woods || more.hills ? { ...own, hills: own.hills + (more.hills ?? 0), woods: own.forest ? own.woods : own.woods + (more.woods ?? 0) } : own;
    this.shape = shape;
    // A fair kind's place in its list is in its seed; a set piece's is its own figure, which the list's growing does not move.
    const index = kind in SET_SEED ? SET_SEED[kind]! : MAP_KINDS.indexOf(kind);
    const base = (seed >>> 0) * 2 + (index % 2) + (index < 2 ? 0 : index * 1000003);
    this.base = base;
    this.n = Array.from({ length: 9 }, (_, k) => new Noise(base * 101 + k + 1));
    const next = stream(base * 7919 + 13);
    const between = (a: number, b: number): number => a + (b - a) * next();
    this.river = shape.river;
    this.bend = this.river ? between(3, 5.5) : between(1.6, 2.8);
    this.fords = this.river ? [-(FIELD_D / 2 - 3.5), 0, FIELD_D / 2 - 3.5] : [];
    const cx = this.river ? this.bend : this.ridgeX(CROSS_Z);
    this.crossings = [{ x: cx, y: CROSS_Z }, { x: -cx, y: -CROSS_Z }];

    // The west's village: at the northern crossing, on its own side of it. The east's is that turned about.
    // A city's middle is its church's square, west of the avenue through the field's middle.
    const tx = shape.city ? -CITY_X * 1.5 - 0.3 : -cx - (this.river ? 3.6 : 6);
    const tz = shape.city ? 0 : -CROSS_Z;
    this.town = shape.city ? { x: tx, y: tz + 1.5 } : { x: tx - 0.1, y: tz + 0.8 };
    const level = Math.max(0.3, this.figures(tx, tz, true).h);
    const house = (x: number, z: number, turn: number, which: number, at: number, of: readonly PropModel[] = HOUSES): void => {
      for (const [hx, hz, t] of [[x, z, turn], [-x, -z, turn + 180]] as const) {
        this.buildings.push({ model: of[which % of.length]!, x: hx, z: hz, turn: t, level: at, inner: 0.8, outer: 1.7, size: [HOUSE[0], HOUSE[1], HOUSE_PAD] });
      }
    };
    const village: readonly (readonly [number, number, number])[] = [[0.7, -1.25, 6], [-1.2, 1.2, 172], [-2.8, -1.3, -10], [-3.1, 1.35, 14], [0.8, 1.3, -8]];
    if (!shape.city) village.forEach(([ox, oz, turn], k) => house(tx + ox, tz + oz, turn + between(-6, 6), k, level));
    // The church on the west's side; on the east's its ground, turned half about, is the mill's walled yard.
    const church: readonly [number, number, number] = shape.city ? [tx, tz, between(-4, 4)] : [tx - 5, tz - 2.2, between(-12, 12)];
    if (shape.city) {
      // Houses on a lattice west of the avenue, but where the two roads run and about the church; one in eight is a yard.
      for (let i = 0; i < CITY_COLS; i++) {
        for (let j = 0; j < CITY_ROWS; j++) {
          const x = -(i + 0.5) * CITY_X - 0.3;
          const z = (j - (CITY_ROWS - 1) / 2) * CITY_Z;
          const turn = (next() < 0.5 ? 0 : 180) + between(-4, 4);
          const which = Math.floor(next() * TOWN_HOUSES.length);
          const yard = next() < 0.125;
          if (yard || Math.hypot(x - church[0], z - church[1]) < 2.3) continue;
          if (this.crossings.some((c) => Math.abs(z - this.roadZ(c, x)) < 1.05)) continue;
          house(x, z, turn, which, level, TOWN_HOUSES);
        }
      }
    }
    this.buildings.push({ model: 'church', x: church[0], z: church[1], turn: church[2], level, inner: 1.35, outer: 2.3, size: CHURCH_GROUND });
    this.buildings.push({ model: 'mill', x: -church[0], z: -church[1], turn: church[2] + 180, level, inner: 1.35, outer: 2.3, size: CHURCH_GROUND });

    // What a place is kept clear of: the villages, where the sides form up, the water.
    const far = (x: number, z: number, from: number): boolean => {
      for (const p of [{ x: tx - 1.5, y: tz }, { x: -tx + 1.5, y: -tz }]) if (Math.hypot(x - p.x, z - p.y) < from + 3) return false;
      for (const p of [this.deploy, { x: -this.deploy.x, y: 0 }]) if (Math.abs(x - p.x) < from + 4 && Math.abs(z - p.y) < from + 8) return false;
      if (shape.city && Math.abs(x) < CITY_HALF[0] + from + 1 && Math.abs(z) < CITY_HALF[1] + from + 1) return false;
      return !this.river || Math.abs(x - this.riverX(z)) > from + 2.5;
    };
    /** A place of the western half by the draws, kept clear by `from`; null where none was found. */
    const place = (x0: number, x1: number, z0: number, z1: number, from: number): [number, number] | null => {
      for (let k = 0; k < 40; k++) {
        const x = between(x0, x1);
        const z = between(z0, z1);
        if (far(x, z, from)) return [x, z];
      }
      return null;
    };
    const hw = FIELD_W / 2;
    const hd = FIELD_D / 2;
    // A farm behind the west's line, and the east's.
    const farm = place(-hw + 5, -hw + 14, -hd + 4, hd - 4, 1.5);
    if (farm) {
      const at = Math.max(0.3, this.figures(farm[0], farm[1], true).h);
      house(farm[0], farm[1], between(-30, 30), 2, at);
      house(farm[0] + 1.7, farm[1] + 1.2, between(60, 120), 0, at);
      this.crops.push([farm[0] - 2.6, farm[1] + 0.4, between(1.3, 2), between(0.9, 1.4), between(-20, 20)]);
    }
    // The fields by the village; a city's are out past its last houses.
    // Both short of where the west forms up: stooks are in the way of a line.
    const fx = shape.city ? -CITY_HALF[0] - 0.8 : tx;
    const second: readonly [number, number] = shape.city ? [fx - 2.2, tz - 5.4] : [fx - 6.5, tz + 1.6];
    this.crops.push([fx - 2, tz + 3.6, between(1.4, 2.2), between(0.9, 1.3), between(-12, 12)]);
    this.crops.push([second[0], second[1], between(1.2, 1.8), between(0.9, 1.3), between(60, 110)]);
    for (let k = 0; k < shape.hills; k++) {
      const r = between(3, 5.5);
      const p = place(-hw + 2, -3, -hd + 1, hd - 1, r * 0.7);
      if (p) this.hills.push([p[0], p[1], r, between(0.7, 1.4)]);
    }
    for (let k = 0; k < shape.woods; k++) {
      const r = between(2.2, 4.6);
      const p = place(-hw + 1, -1, -hd + 1, hd - 1, r * 0.6);
      if (p) this.woods.push([p[0], p[1], r]);
    }
    if (shape.forest) {
      // Clearings: one on each hill's top (a height to see from), the rest by the draws.
      for (const [x, z, r] of this.hills) this.clearings.push([x, z, r * 0.45]);
      for (let k = 0; k < 6; k++) {
        const r = between(1.8, 3.4);
        const p = place(-hw + 2, -2, -hd + 2, hd - 2, r * 0.5);
        if (p) this.clearings.push([p[0], p[1], r]);
      }
    }
    for (let k = 0; k < shape.marshes; k++) {
      const r = between(1.2, 2.1) * shape.marshBig;
      const z = between(-hd + 3, hd - 3);
      const p: [number, number] | null = this.river ? [this.riverX(z) - 2.2 - r * 0.6, z] : place(-hw + 4, -6, -hd + 3, hd - 3, r);
      if (p && Math.hypot(p[0] - tx, p[1] - tz) > r + 5) this.marsh.push([p[0], p[1], r]);
    }
    for (let k = 0; k < shape.ponds; k++) {
      const r = between(1.3, 2.2);
      const p = place(-hw + 4, -7, -hd + 3, hd - 3, r + 1);
      if (p) this.ponds.push([p[0], p[1], r]);
    }
    for (let k = 0; k < shape.rocks; k++) {
      const hill = this.hills[k % Math.max(1, this.hills.length)];
      const p = hill && k < 8 ? ([hill[0] + between(-1.6, 1.6), hill[1] + between(-1.6, 1.6)] as [number, number]) : place(-hw + 1, -2, -hd + 1, hd - 1, 1);
      if (p && far(p[0], p[1], 0.5)) this.rocks.push([p[0], p[1], between(0.2, 0.34)]);
    }
    // Each feature and its like turned half about the middle.
    for (const list of [this.hills, this.woods, this.marsh, this.ponds, this.crops, this.rocks, this.clearings] as (readonly number[])[][]) {
      for (const f of [...list]) list.push([-f[0]!, -f[1]!, ...f.slice(2)]);
    }
  }

  /** The river: from the north to the south through the middle, square under each bridge. */
  riverX(z: number): number {
    return this.bend * Math.sin((Math.PI * z) / (2 * CROSS_Z)) + 7 * Math.sin(0.045 * z) * smoothstep(24, 50, Math.abs(z));
  }

  /** The ridge's crest: where it runs, and how high it stands there (low in its two passes). */
  private ridgeX(z: number): number {
    return this.bend * Math.sin(0.15 * z);
  }

  private crest(z: number): number {
    const { crest, passDip, passWide } = this.shape;
    const pass = Math.exp(-(((z - CROSS_Z) / passWide) ** 2)) + Math.exp(-(((z + CROSS_Z) / passWide) ** 2));
    return crest * (1 - passDip * Math.min(1, pass));
  }

  private ford(z: number): number {
    let f = 0;
    for (const zf of this.fords) f += Math.exp(-(((z - zf) / 1.5) ** 2));
    return Math.min(1, f);
  }

  private riverHalf(z: number): number {
    // Of one width under the bridges, which are of one length.
    const calm = 1 - Math.exp(-(((Math.abs(z) - CROSS_Z) / 2.2) ** 2));
    return (1.15 + 0.14 * Math.cos(0.9 * z) * calm) * (1 + 0.5 * this.ford(z)) + 8 * smoothstep(26, 60, Math.abs(z));
  }

  /** The road through a crossing, east and west of it: how far south it runs at `x`. */
  private roadZ(c: Point, x: number): number {
    const dx = x - c.x;
    const half = this.river ? BRIDGE_HALF : 0;
    return c.y + 0.9 * Math.sin(0.35 * dx) * smoothstep(half, half + 3.5, Math.abs(dx));
  }

  /** The figures of a place. `raw`: the ground as it lay before anything was built on it. */
  figures(x: number, z: number, raw = false, f: Fig = { h: 0, s: 0, dirt: 0, crop: 0, wood: 0, wet: 0, nearest: 0, past: 0, out: 0 }): Fig {
    const n = this.n;
    const lump = n[2]!.even(x, z, 0.3, 3);
    let h = 0.36 + 0.2 * n[0]!.even(x, z, 0.09, 4) + 0.07 * n[1]!.even(x, z, 0.22, 3) + 0.02 * n[1]!.even(x, z, 0.6, 2, 9);
    for (const [hx, hz, r, hh] of this.hills) h += hh * Math.exp((-1.3 * ((x - hx) ** 2 + (z - hz) ** 2)) / (r * r)) * (0.92 + 0.22 * lump);
    if (this.shape.crest > 0) h += this.crest(z) * Math.exp(-1.3 * ((x - this.ridgeX(z)) / this.shape.crestWide) ** 2) * (0.9 + 0.25 * lump);
    if (this.shape.crags > 0) {
      // Crags on the wall, none in its passes: ridges of a noise, the sharper the higher.
      const wall = this.crest(z) * Math.exp(-1.3 * ((x - this.ridgeX(z)) / this.shape.crestWide) ** 2);
      h += this.shape.crags * smoothstep(1.1, 3.2, wall) * (1 - 2 * Math.abs(n[8]!.even(x, z, 0.42, 3))) ** 2;
    }
    // Past the field the land rises: hills about it, mountains far off.
    const out = Math.max(Math.abs(x) - (FIELD_W / 2 + MARGIN), Math.abs(z) - (FIELD_D / 2 + MARGIN), 0);
    const rise = smoothstep(0, 24, out);
    const peak = smoothstep(16, 78, out);
    h += rise * (0.5 + (0.5 + 0.5 * n[3]!.even(x, z, 0.06, 3)));
    if (peak > 0) h += peak * (2 + 14 * (1 - Math.abs(n[4]!.even(x, z, 0.017, 4))) ** 2);
    const upland = h;

    // Water: the river and the ponds. `s` is 1 at the water's edge, less in it.
    let s = 99;
    let depth = 0.5;
    let half = 1;
    let ford = 0;
    if (this.river) {
      const slope = (this.riverX(z + 0.05) - this.riverX(z - 0.05)) / 0.1;
      half = this.riverHalf(z);
      ford = this.ford(z);
      s = Math.abs(x - this.riverX(z)) / Math.sqrt(1 + slope * slope) / half;
      depth = 0.5 * (1 - ford) + 0.065 * ford;
    }
    if (this.ponds.length > 0) {
      const ragged = 1 + 0.16 * n[6]!.even(x, z, 0.5);
      for (const [px, pz, r] of this.ponds) {
        const sp = (Math.hypot(x - px, z - pz) * ragged) / r;
        if (sp < s) {
          s = sp;
          depth = 0.42;
          half = r;
        }
      }
    }
    const beyond = (s - 1) * half;
    const plain = 0.15 + 0.04 * n[1]!.even(x, z, 0.3);
    h = plain + (h - plain) * smoothstep(0, 3 + 10 * rise, beyond);
    const bank = smoothstep(0.86, 1.55, s);
    h = -depth * (1 - smoothstep(0.42, 1, s)) * (1 - bank) + h * bank;

    // A bridge's ends: level ground to step on to it from.
    let pad = 0;
    if (this.river) {
      for (const c of this.crossings) pad = Math.max(pad, Math.exp(-(((Math.abs(x - c.x) - (BRIDGE_HALF + 0.25)) / 0.95) ** 2 + (z - c.y) ** 2)));
      pad = Math.min(1, pad * 1.25) * smoothstep(1, 1.5, s);
      h += (BRIDGE_ENDS - h) * pad;
    }
    // What is built stands on level ground.
    let nearest = 99;
    let built = 0;
    let level = 0;
    for (const b of this.buildings) {
      const d = Math.hypot(x - b.x, z - b.z);
      nearest = Math.min(nearest, d);
      const w = 1 - smoothstep(b.inner, b.outer, d);
      if (w > built) {
        built = w;
        level = b.level;
      }
    }
    if (!raw) h += (level - h) * built * smoothstep(1, 1.4, s);

    // What is painted on it. Bare earth: the roads, the villages, a ford's banks.
    const wobble = n[7]!.even(x, z, 0.9);
    let road = 0;
    for (const c of this.crossings) {
      const rs = (this.roadZ(c, x + 0.05) - this.roadZ(c, x - 0.05)) / 0.1;
      const on = 1 - smoothstep(0.2, 0.44, Math.abs(z - this.roadZ(c, x)) / Math.sqrt(1 + rs * rs) + 0.07 * wobble);
      road = Math.max(road, this.river && Math.abs(x - c.x) <= BRIDGE_HALF - 0.3 ? 0 : on);
    }
    road *= smoothstep(1.05, 1.3, s);
    const village = (1 - smoothstep(0.85, 1.9, nearest + 0.3 * wobble)) * smoothstep(1, 1.3, s);
    const shingle = s > 0.9 ? ford * (1 - smoothstep(1, 2, s)) : 0;
    const dirt = Math.min(1, Math.max(road, village * 0.85, shingle * 0.75, pad * 0.8));
    let crop = 0;
    for (const [cx, cz, cw, cd, turn] of this.crops) {
      const c = Math.cos(rad(turn));
      const sn = Math.sin(rad(turn));
      const u = (x - cx) * c + (z - cz) * sn;
      const v = -(x - cx) * sn + (z - cz) * c;
      crop = Math.max(crop, (1 - smoothstep(cw - 0.14, cw, Math.abs(u))) * (1 - smoothstep(cd - 0.14, cd, Math.abs(v))));
    }
    crop *= (1 - smoothstep(0.2, 0.5, dirt)) * smoothstep(1.2, 1.6, s);

    // Woods: those of the field, and the forest that frames it past its edge.
    const ragged = n[5]!.even(x, z, 0.6);
    let wood = 0;
    for (const [wx, wz, r] of this.woods) wood = Math.max(wood, 1 - smoothstep(r * 0.72, r * 1.05, Math.hypot(x - wx, z - wz) + 0.5 * ragged));
    if (this.shape.forest) {
      // The forest: all of the field but its clearings, where the sides form up, and (below) its roads and its village.
      let open = 0;
      for (const [cx, cz, r] of this.clearings) open = Math.max(open, 1 - smoothstep(r * 0.75, r * 1.1, Math.hypot(x - cx, z - cz) + 0.5 * ragged));
      const formed = 1 - smoothstep(0.8, 1.1, Math.hypot((Math.abs(x) - Math.abs(this.deploy.x)) / 4.5, z / 8.5) + 0.12 * ragged);
      wood = Math.max(wood, (1 - open) * (1 - formed) * smoothstep(1.6, 2.6, nearest));
    }
    const past = Math.max(Math.abs(x) - FIELD_W / 2, Math.abs(z) - FIELD_D / 2);
    if (past > 0.6 && this.shape.framed) wood = Math.max(wood, smoothstep(0.6, 3.2, past) * smoothstep(-0.12, 0.2, n[5]!.even(x, z, 0.07, 3, 40)));
    wood *= smoothstep(1.35, 2.4, s) * (1 - smoothstep(0.1, 0.5, dirt)) * (1 - smoothstep(0.1, 0.5, crop)) * (1 - smoothstep(5, 9, upland));
    let wet = 0;
    for (const [mx, mz, r] of this.marsh) wet = Math.max(wet, 1 - smoothstep(r * 0.6, r, Math.hypot(x - mx, z - mz) + 0.3 * ragged));
    wet *= smoothstep(0.98, 1.1, s) * (1 - smoothstep(0.2, 0.6, dirt));
    wood *= 1 - wet;
    if (h > this.shape.alpine - 0.3) wood = 0;

    f.h = h;
    f.s = s;
    f.dirt = dirt;
    f.crop = crop;
    f.wood = wood;
    f.wet = wet;
    f.nearest = nearest;
    f.past = past;
    f.out = out;
    return f;
  }
}

/** The grid's lines along one axis: `CELL` apart over the field and its margin, then farther and farther apart. */
function axisLines(half: number): { lines: Float64Array; far: number; inner: number } {
  const n = Math.round((half + MARGIN) / CELL);
  const far: number[] = [];
  let step = CELL;
  let at = half + MARGIN;
  while (at < FAR) {
    step = Math.min(STEP_MAX, step * STEP_GROWS);
    at += step;
    far.push(at);
  }
  const inner = Array.from({ length: 2 * n + 1 }, (_, k) => (k - n) * CELL);
  return { lines: Float64Array.from([...far.map((v) => -v).reverse(), ...inner, ...far]), far: far.length, inner: inner.length };
}

/** Whether a place is within `pad` of a building's walls (it is turned as Blender turns it: the page's z is its −y). */
function within(x: number, z: number, b: Building): boolean {
  const c = Math.cos(rad(b.turn));
  const s = Math.sin(rad(b.turn));
  const bx = x - b.x;
  const by = -(z - b.z);
  return Math.abs(bx * c + by * s) < b.size[0] / 2 + b.size[2] && Math.abs(-bx * s + by * c) < b.size[1] / 2 + b.size[2];
}

const made = new Map<string, Country>();

/** Where the shore runs, from the middle, and how far inland the beach is sand. */
const SHORE_X = -(FIELD_W / 2 - 3.5);
const BEACH = 4.5;
const SHORE_Z = -(FIELD_D / 2 - 3.5);
/**
 * How far a place is inland of the shore (less than 0: in the sea). `edge`: where the sea is (`true`, as it was
 * before there were four: the east).
 */
export function inland(x: number, z: number, edge: Edge | boolean = false): number {
  const at = edge === true ? 'east' : edge === false ? 'west' : edge;
  if (at === 'north' || at === 'south') {
    const sx = at === 'south' ? -x : x;
    const sz = at === 'south' ? -z : z;
    return sz - (SHORE_Z + 0.9 * Math.sin(0.23 * sx) + 0.45 * Math.sin(0.61 * sx + 1.3));
  }
  const sx = at === 'east' ? -x : x;
  const sz = at === 'east' ? -z : z;
  return sx - (SHORE_X + 0.9 * Math.sin(0.23 * sz) + 0.45 * Math.sin(0.61 * sz + 1.3));
}

/**
 * The country of a kind and a seed: made once, and kept (`fresh`: made anew, and not kept). `turned`: a set piece
 * turned half about, its sea in the east; the fair kinds are the same turned, and take no notice.
 */
export function makeCountry(kind: MapKind, seed: number, fresh = false, turned = false, place?: Ground): Country {
  const landing = SHAPES[kind].sea;
  turned = turned && landing;
  // A set piece's sea is its own; another kind's is the place's.
  const edge: Edge | null = landing ? (turned ? 'east' : 'west') : (place?.shore ?? null);
  const sea = edge !== null;
  const key = `${kind}:${seed}${turned ? ':turned' : ''}${landing ? '' : groundKey(place)}`;
  const had = made.get(key);
  if (had && !fresh) return had;
  const lay = new Layout(kind, seed, landing ? {} : place);
  const ax = axisLines(FIELD_W / 2);
  const az = axisLines(FIELD_D / 2);
  const xs = ax.lines;
  const zs = az.lines;
  const cols = xs.length;
  const rows = zs.length;
  const count = cols * rows;
  const heights = new Float32Array(count);
  const paint = new Float32Array(count * 4);
  // The fine grid's own figures: its heights, and what its kinds are read from.
  const nx = ax.inner;
  const nz = az.inner;
  const ground = new Float32Array(nx * nz);
  const kinds = new Uint8Array(nx * nz);
  const fig = lay.figures(0, 0);
  // Half the land, and each place's like turned half about the middle: the same to the bit.
  for (let n = 0; n <= count >> 1; n++) {
    const i = n % cols;
    const j = (n - i) / cols;
    lay.figures(xs[i]!, zs[j]!, false, fig);
    for (const at of [n, count - 1 - n]) {
      heights[at] = fig.h;
      paint.set([fig.dirt, fig.crop, fig.wood, fig.wet], at * 4);
    }
    const fi = i - ax.far;
    const fj = j - az.far;
    if (fi < 0 || fj < 0 || fi >= nx || fj >= nz) continue;
    let kind: number = lay.shape.base;
    if (fig.crop > 0.5 || fig.dirt > 0.5) kind = Terrain.plains;
    if (fig.h > 0.92) kind = Terrain.hills;
    if (fig.wood > 0.5) kind = Terrain.forest;
    if (fig.wet > 0.5) kind = Terrain.marsh;
    if (fig.h > lay.shape.alpine) kind = Terrain.mountains;
    if (fig.nearest < 1.45 && fig.h > 0) kind = Terrain.urban;
    for (const at of [fj * nx + fi, nx * nz - 1 - (fj * nx + fi)]) kinds[at] = kind;
  }
  if (sea) {
    // The sea is let in at one side: the land falls to a beach and under the water, and nothing is painted there.
    for (let n = 0; n < count; n++) {
      const i = n % cols;
      const d = inland(xs[i]!, zs[(n - i) / cols]!, edge!);
      if (d >= BEACH + 0.5) continue;
      const beach = d >= 0 ? 0.02 + 0.018 * d : Math.max(-0.75, 0.3 * d);
      const w = smoothstep(0.5, BEACH + 0.5, d);
      heights[n] = beach + (heights[n]! - beach) * w;
      for (let c = 0; c < 4; c++) paint[n * 4 + c]! *= w;
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) ground[j * nx + i] = heights[(j + az.far) * cols + i + ax.far]!;
  // What goes by the heights and by what is built: steep ground, water, walls.
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const at = j * nx + i;
      const h = ground[at]!;
      const gx = (ground[j * nx + Math.min(nx - 1, i + 1)]! - ground[j * nx + Math.max(0, i - 1)]!) / (2 * CELL);
      const gz = (ground[Math.min(nz - 1, j + 1) * nx + i]! - ground[Math.max(0, j - 1) * nx + i]!) / (2 * CELL);
      // A beach is open sand.
      if (sea && inland(xs[ax.far]! + i * CELL, zs[az.far]! + j * CELL, edge!) < BEACH) kinds[at] = Terrain.plains;
      if (Math.hypot(gx, gz) > 0.8 && kinds[at] !== Terrain.urban && h >= 0) kinds[at] = Terrain.mountains;
      if (h > lay.shape.cliff) kinds[at] = Terrain.solid;
      if (h < -0.004) kinds[at] = Terrain.crossing;
      if (h < -WADE) kinds[at] = Terrain.water;
    }
  }
  const x0 = xs[ax.far]!;
  const z0 = zs[az.far]!;
  for (const b of lay.buildings) {
    const reach = Math.hypot(b.size[0], b.size[1]) / 2 + b.size[2] + CELL;
    for (let j = Math.max(0, Math.floor((b.z - reach - z0) / CELL)); j <= Math.min(nz - 1, Math.ceil((b.z + reach - z0) / CELL)); j++) {
      for (let i = Math.max(0, Math.floor((b.x - reach - x0) / CELL)); i <= Math.min(nx - 1, Math.ceil((b.x + reach - x0) / CELL)); i++) {
        // A wall and its like turned about: the church's ground is the mill's yard.
        if (within(x0 + i * CELL, z0 + j * CELL, b)) kinds[j * nx + i] = kinds[nx * nz - 1 - (j * nx + i)] = Terrain.solid;
      }
    }
  }
  if (sea && !landing) {
    // A place's shore takes the houses that stood where it is: their ground is open sand, or the sea.
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const at = j * nx + i;
        if (kinds[at] !== Terrain.solid || ground[at]! > lay.shape.cliff || inland(x0 + i * CELL, z0 + j * CELL, edge!) > BEACH) continue;
        kinds[at] = ground[at]! < -WADE ? Terrain.water : ground[at]! < -0.004 ? Terrain.crossing : Terrain.plains;
      }
    }
  }

  const props: Prop[] = [];
  const solids: Solid[] = [];
  const height = (x: number, z: number): number => lay.figures(x, z, false, fig).h;
  for (const b of lay.buildings) props.push({ model: b.model, x: b.x, y: b.level, z: b.z, turn: rad(b.turn), scale: 1 });
  const bridges: Bridge[] = [];
  if (lay.river) {
    for (const c of lay.crossings) {
      bridges.push({ x: c.x, y: c.y, halfLength: BRIDGE_HALF, halfWidth: BRIDGE_WALK, ends: BRIDGE_ENDS, hump: BRIDGE_HUMP });
      props.push({ model: 'bridge', x: c.x, y: 0, z: c.y, turn: 0, scale: 1 });
    }
  }
  const next = stream(lay.base * 104729 + 7);
  for (const [x, z, r] of lay.rocks) {
    props.push({ model: 'rock', x, y: height(x, z), z, turn: next() * Math.PI * 2, scale: r });
    solids.push({ x, y: z, r });
  }
  // Stooks in the crop, each with its like turned about.
  for (const [cx, cz, cw, cd] of lay.crops.slice(0, lay.crops.length / 2)) {
    for (let k = 0; k < 3; k++) {
      const ox = (next() * 2 - 1) * cw * 0.6;
      const oz = (next() * 2 - 1) * cd * 0.6;
      for (const [x, z] of [[cx + ox, cz + oz], [-cx - ox, -cz - oz]] as const) {
        props.push({ model: 'stook', x, y: height(x, z), z, turn: 0, scale: 1 });
        solids.push({ x, y: z, r: 0.17 });
      }
    }
  }

  // Trees: where the woods are, well apart on the field (a tank passes between two), and a few alone. Each with
  // its twin: the places are tried over the western half.
  const trees: Land['trees'][number][] = [];
  const placed = new Map<number, [number, number, number][]>();
  const bin = (x: number, z: number): number => (Math.floor(x / 2.7) + 256) * 1024 + Math.floor(z / 2.7) + 256;
  const clear = (x: number, z: number, gap: number): boolean => {
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (const [px, pz, pg] of placed.get(bin(x + di * 2.7, z + dj * 2.7)) ?? []) if (Math.hypot(px - x, pz - z) < Math.max(gap, pg)) return false;
      }
    }
    return true;
  };
  const span = 26;
  for (let k = 0; k < 9000; k++) {
    const x = -(FIELD_W / 2 + span) * next();
    const z = (FIELD_D / 2 + span) * (next() * 2 - 1);
    const u = next();
    const which = next();
    const size = next();
    const turns = [next(), next()];
    lay.figures(x, z, false, fig);
    const onField = fig.past < 0.6;
    let lone = fig.wood < 0.08 && fig.s > 2.2 && fig.dirt < 0.05 && fig.crop < 0.05 && fig.nearest > 2.4 && fig.h < 4 && fig.h < lay.shape.alpine - 0.3;
    if (lone && onField && Math.abs(Math.abs(x) - Math.abs(lay.deploy.x)) < 5 && Math.abs(z) < 9) lone = false;
    let gap: number;
    let tree: number;
    if (fig.wood > 0.45 && u < 0.9) {
      gap = onField ? 1.3 : 1.25 + 1.6 * smoothstep(0, 16, fig.out);
      tree = lay.shape.pines || pineAt(lay, x, z) > 0.12 ? 1 : which < 0.22 ? 2 : 0;
    } else if (lay.shape.palms) {
      // Palms: by the pool and by the houses, and nowhere else.
      const by = (fig.s > 1.15 && fig.s < 3.4) || (fig.nearest > 1.7 && fig.nearest < 4.5);
      if (!by || fig.dirt > 0.3 || fig.crop > 0.05 || u >= 0.16) continue;
      gap = 1.5;
      tree = 4;
    } else if (lone && u < 0.012) {
      gap = 2.6;
      // A cold country's lone trees are firs and birches.
      tree = which < 0.3 ? 2 : lay.shape.climate === 'cold' ? 1 : 0;
    } else if ((fig.wood > 0.12 && fig.wood <= 0.45) || (fig.s > 1.12 && fig.s < 1.7 && fig.dirt < 0.2)) {
      if (u >= 0.3 || fig.nearest <= 1.6) continue;
      gap = 0.75;
      tree = 3;
    } else continue;
    if (!clear(x, z, gap) || !clear(-x, -z, gap) || 2 * Math.hypot(x, z) < gap) continue;
    const big = (0.82 + 0.4 * size) * (1 + 0.25 * smoothstep(0, 10, fig.out));
    [[x, z], [-x, -z]].forEach(([px, pz], t) => {
      const list = placed.get(bin(px!, pz!));
      if (list) list.push([px!, pz!, gap]);
      else placed.set(bin(px!, pz!), [[px!, pz!, gap]]);
      // The twin is as big, turned its own way.
      trees.push({ x: px!, y: pz!, h: fig.h - 0.03, kind: TREES[tree]!, size: big, turn: turns[t]! * Math.PI * 2 });
      if (tree !== 3 && Math.abs(px!) < FIELD_W / 2 + 1 && Math.abs(pz!) < FIELD_D / 2 + 1) solids.push({ x: px!, y: pz!, r: 0.1 * big });
    });
  }

  if (sea) {
    // Nothing stands on the beach or in the water but the barges the landing came in.
    const dry = (x: number, z: number): boolean => inland(x, z, edge!) > (landing ? BEACH - 1 : BEACH + 1.5);
    for (const list of [trees, solids]) list.splice(0, list.length, ...list.filter((t) => dry(t.x, t.y)) as never[]);
    props.splice(0, props.length, ...props.filter((p) => dry(p.x, p.z)));
    // A shore nobody landed on has no barges; a place's that someone did, on a side's back, has.
    const landed = landing || (place?.barges === true && (edge === 'west' || edge === 'east'));
    const way = turned || (!landing && edge === 'east') ? -1 : 1;
    for (let k = 0; landed && k < 5; k++) {
      const z = (k - 2) * 3.4 + 0.8 * Math.sin(k * 2.1 + lay.base);
      const x = SHORE_X + 0.9 * Math.sin(0.23 * z) + 0.45 * Math.sin(0.61 * z + 1.3) - 0.25;
      props.push({ model: 'barge', x: way * x, y: 0, z: way * z, turn: (way < 0 ? Math.PI : 0) + 0.12 * Math.sin(k * 1.7), scale: 1 });
    }
  }
  const land = makeLand({
    name: kind, w: FIELD_W, d: FIELD_D, cell: CELL, cols: nx, rows: nz, x0, y0: z0, ground, kinds, bridges,
    deploy: [lay.deploy, { x: -lay.deploy.x, y: -lay.deploy.y }], town: lay.town, trees, solids,
  });
  const country: Country = { land, xs, zs, heights, paint, props, climate: lay.shape.climate };
  if (!fresh) made.set(key, country);
  return country;
}

const pines = new WeakMap<Layout, Noise>();
/** Where the pines stand among the oaks: a noise of the layout's own. */
function pineAt(lay: Layout, x: number, z: number): number {
  let n = pines.get(lay);
  if (!n) {
    n = new Noise(Math.round(lay.crossings[0]!.x * 1000) + 77);
    pines.set(lay, n);
  }
  return n.even(x, z, 0.11);
}
