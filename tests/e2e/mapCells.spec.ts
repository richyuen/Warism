import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { GROUND_CAST, GROUND_CLASSES, groundWarp } from '../../src/render/map/ground';
import { borderShare, borderWidthPx, type MapRenderer } from '../../src/render/map/MapRenderer';
import { zoomOf } from '../../src/render/sizeScale';
import { MAP_INK_RGB } from '../../src/shared/printedSea';
import { Terrain } from '../../src/shared/terrain';

// ROADMAP R515: the map's pass weighs who holds the cells about a pixel, and the kinds of ground about it, without a table. Here both are weighed beside it, by the
// rule alone, on a small map of made-up cells where every neighbourhood is another: each pixel has the colour the rule gives it.
//
// The renderer is the page's own, made once more for a canvas and a map of this test's; no coast is loaded, so a cell that nobody holds is sea.

const [W, H] = [48, 32];
const SCALE = 20;
const [WIDTH, HEIGHT] = [960, 640];
const COLOURS = [0x3060a0, 0xd04040, 0x40c040, 0xd0c040, 0xa050c0];

type Rgb = [number, number, number];
const rgb = (c: number): Rgb => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const times = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Numbers from 0 to 1, the same in every run. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return ((s >>> 8) & 0xffff) / 65536;
  };
}

interface Made {
  wrapX: boolean;
  cx: number;
  cy: number;
  owner: number[];
  controller: number[];
  /** With the ground: each cell's kind, each kind's colour, and how light it is. */
  ground?: { kinds: number[]; colours: number[]; light: number[] };
}

/** The picture of a made-up map, its rows from the bottom up as the GPU gives them. */
async function picture(page: Page, made: Made): Promise<Buffer> {
  const text = await page.evaluate(
    ({ made, W, H, SCALE, WIDTH, HEIGHT, COLOURS }) => {
      type Inside = { -readonly [K in keyof MapRenderer]: MapRenderer[K] } & { ground: Float32Array };
      const Renderer = (window.__warsim!.view as unknown as { map: { constructor: typeof MapRenderer } }).map.constructor;
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const gl = canvas.getContext('webgl2', { antialias: false })!;
      const map = new Renderer(gl, W, H, { wrapX: made.wrapX, warp: 0, bumpSlope: 0 }) as unknown as Inside;
      COLOURS.forEach((c, i) => map.setColor(i, c));
      map.setGrid(Uint16Array.from(made.owner), Uint16Array.from(made.controller));
      map.fields = false;
      if (made.ground) {
        map.setTerrain(W, H, Uint8Array.from(made.ground.kinds), made.ground.colours);
        map.setElevation(W, H, new Int16Array(W * H).fill(300));
        // No grain, and level land: its colour is the kinds' alone.
        map.ground = Float32Array.from(made.ground.light.flatMap((l) => [0, 0, l]));
      }
      map.draw({ cx: made.cx, cy: made.cy, scale: SCALE }, 1, made.ground ? 1 : 0);
      const px = new Uint8Array(WIDTH * HEIGHT * 4);
      gl.readPixels(0, 0, WIDTH, HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const error = gl.getError();
      if (error) throw new Error(`WebGL error ${error}`);
      map.dispose();
      let s = '';
      for (let i = 0; i < px.length; i += 8192) s += String.fromCharCode(...px.subarray(i, i + 8192));
      return btoa(s);
    },
    { made, W, H, SCALE, WIDTH, HEIGHT, COLOURS },
  );
  return Buffer.from(text, 'base64');
}

interface Judged {
  judged: number;
  /** Too near to a tie, where the last bit of a sum decides. */
  close: number;
  wrong: number;
  first: string;
}

/** Each pixel against the colours the rule lets it have (null: too close to say; undefined: not asked for). */
function judge(px: Buffer, made: Made, rule: (x: number, y: number, fx: number, fy: number) => Rgb[] | null | undefined): Judged {
  const out: Judged = { judged: 0, close: 0, wrong: 0, first: '' };
  for (let row = 0; row < HEIGHT; row++) {
    for (let col = 0; col < WIDTH; col++) {
      // (Its place in cells, and as the pass counts pixels: from the bottom left.)
      const [x, y] = [made.cx + (col + 0.5 - WIDTH / 2) / SCALE, made.cy + (row + 0.5 - HEIGHT / 2) / SCALE];
      const want = rule(x, y, col + 0.5, HEIGHT - row - 0.5);
      if (want === undefined) continue;
      if (want === null) {
        out.close++;
        continue;
      }
      out.judged++;
      const i = ((HEIGHT - 1 - row) * WIDTH + col) * 4;
      if (want.some((c) => c.every((v, k) => Math.abs(v * 255 - px[i + k]!) <= 2))) continue;
      out.wrong++;
      out.first ||= `at cell ${x.toFixed(2)}, ${y.toFixed(2)}: ${px[i]}, ${px[i + 1]}, ${px[i + 2]}, not ${want.map((c) => c.map((v) => Math.round(v * 255)).join(', ')).join(' or ')}`;
    }
  }
  return out;
}

/** The cubic B-spline of a cell `d` cells away, and its slope. */
const weight = (d: number): number => {
  const a = Math.abs(d);
  return a < 1 ? (4 - 6 * a * a + 3 * a ** 3) / 6 : a < 2 ? (2 - a) ** 3 / 6 : 0;
};
const slope = (d: number): number => {
  const a = Math.abs(d);
  return Math.sign(d) * (a < 1 ? (9 * a * a - 12 * a) / 6 : a < 2 ? -((2 - a) ** 2) / 2 : 0);
};

/** The index of a cell, or -1 beyond the map. */
const cellAt = (i: number, j: number, wrapX: boolean): number => (j < 0 || j >= H || (!wrapX && (i < 0 || i >= W)) ? -1 : j * W + (((i % W) + W) % W));

/** The rule of the political map: who holds most of the cells about a place has it, in his colour; hatched in another's where most of his cells there are that one's; a line where the next holder is as strong. */
function held(made: Made): (x: number, y: number, fx: number, fy: number) => Rgb[] | null {
  const ink: Rgb = [MAP_INK_RGB[0], MAP_INK_RGB[1], MAP_INK_RGB[2]];
  const halfW = Math.max(0.5 * borderWidthPx(1.25, zoomOf(SCALE)), 0.5);
  return (x, y, fx, fy) => {
    const by = new Map<number, { w: number; occupied: number; whose: number; gx: number; gy: number }>();
    for (let j = Math.floor(y - 0.5) - 1; j <= Math.floor(y - 0.5) + 2; j++) {
      for (let i = Math.floor(x - 0.5) - 1; i <= Math.floor(x - 0.5) + 2; i++) {
        const c = cellAt(i, j, made.wrapX);
        const [id, own] = c < 0 ? [0, 0] : [made.controller[c]!, made.owner[c]!];
        const [dx, dy] = [x - i - 0.5, y - j - 0.5];
        const w = weight(dx) * weight(dy);
        const h = by.get(id) ?? { w: 0, occupied: 0, whose: 0, gx: 0, gy: 0 };
        h.w += w;
        h.gx += slope(dx) * weight(dy);
        h.gy += weight(dx) * slope(dy);
        if (id !== 0 && own !== 0 && own !== id) {
          h.occupied += w;
          h.whose = own;
        }
        by.set(id, h);
      }
    }
    const [[best, a], next, third] = [...by].sort((p, q) => q[1].w - p[1].w) as [[number, NonNullable<ReturnType<typeof by.get>>], ...[number, NonNullable<ReturnType<typeof by.get>>][]];
    if (y < 0 || y >= H) return [rgb(COLOURS[0]!)];
    if (next && a.w - next[1].w < 1e-4) return null;
    if (best === 0) return [rgb(COLOURS[0]!)];
    let can: Rgb[] = [rgb(COLOURS[best]!)];
    if (Math.abs(a.occupied - 0.5 * a.w) < 1e-4) return null;
    if (a.occupied > 0.5 * a.w) {
      const [dark, light] = [times(can[0]!, 0.72), mix(can[0]!, rgb(COLOURS[a.whose]!), 0.35)];
      // (A stripe begins at every seventh pixel, where the GPU's division may fall to either side.)
      const along = (fx + fy) % 7;
      can = along === 0 ? [dark, light] : [along / 7 >= 0.5 ? light : dark];
    }
    if (next) {
      const reach = Math.hypot(a.gx - next[1].gx, a.gy - next[1].gy);
      const px = ((a.w - next[1].w) * SCALE) / Math.max(reach, 1e-6);
      if (third && next[1].w - third[1].w < 1e-4 && px < 2 * halfW + 2) return null;
      const line = next[0] === 0 ? halfW : Math.max(0.38, halfW * 0.6);
      const share = (1 - smooth(line - 0.5, line + 0.5, px)) * borderShare(zoomOf(SCALE)) * (next[0] === 0 ? 0.9 : 0.8);
      can = can.map((c) => mix(c, ink, share));
    }
    return can;
  };
}

/** The rule of the ground: of the kinds of the nine cells about a place, those of land, the kind with the greater share by far the more. */
function ground(made: Made): (x: number, y: number) => Rgb[] | undefined {
  const g = made.ground!;
  const near = (d: number): number => {
    const a = Math.abs(d);
    return a < 0.5 ? 0.75 - a * a : a < 1.5 ? 0.5 * (1.5 - a) ** 2 : 0;
  };
  return (x, y) => {
    // (Nobody holds what lies beyond the map's first row and its last: along them runs a border, with more of the nation's colour.)
    if (y < 1 || y >= H - 1 || g.kinds[cellAt(Math.floor(x), Math.floor(y), made.wrapX)] === Terrain.Water) return undefined;
    const [ax, ay] = groundWarp(x, y, made.wrapX ? W : 0);
    const share = new Float64Array(GROUND_CLASSES);
    for (let j = Math.floor(ay) - 1; j <= Math.floor(ay) + 1; j++) {
      for (let i = Math.floor(ax) - 1; i <= Math.floor(ax) + 1; i++) {
        const c = cellAt(i, j, made.wrapX);
        share[c < 0 ? 0 : g.kinds[c]!]! += near(ax - i - 0.5) * near(ay - j - 0.5);
      }
    }
    let [sum, light, colour] = [0, 0, [0, 0, 0] as Rgb];
    for (let t = Terrain.Plains; t < GROUND_CLASSES; t++) {
      const k = share[t]! ** 3;
      const c = rgb(g.colours[t]!);
      sum += k;
      light += g.light[t]! * k;
      colour = [colour[0] + c[0] * k, colour[1] + c[1] * k, colour[2] + c[2] * k];
    }
    if (sum === 0) [sum, light, colour] = [1, g.light[Terrain.Plains]!, rgb(g.colours[Terrain.Plains]!)];
    // One nation holds it all: of its colour the cast that lies on all land.
    return [times(mix(times(colour, 1 / sum), rgb(COLOURS[1]!), GROUND_CAST), light / sum)];
  };
}

/** Cells in small lots, and some of their own. */
function lots(next: () => number, kinds: number): number[] {
  const lot = Array.from({ length: W * H }, () => Math.floor(next() * kinds));
  return Array.from({ length: W * H }, (_, c) => (next() < 0.25 ? Math.floor(next() * kinds) : lot[(Math.floor(c / W) >> 1) * W + ((c % W) >> 1)]!));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?scenario=toy&paused=1');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0);
});

for (const [what, wrapX, cx] of [['that goes round, its seam in the middle', true, 0.37], ['with an edge', false, 15.37]] as const) {
  test(`on a map ${what} each pixel has the colour of who holds most of the cells about it, the hatching of whose they are and the border’s ink`, async ({ page }) => {
    const next = dice(wrapX ? 7 : 8);
    const controller = lots(next, COLOURS.length);
    const owner = controller.map((id) => {
      const r = next();
      return id === 0 || r < 0.1 ? 0 : r < 0.5 ? id : 1 + Math.floor(next() * (COLOURS.length - 1));
    });
    const made: Made = { wrapX, cx, cy: 16.2, owner, controller };
    const j = judge(await picture(page, made), made, held(made));
    console.log(`a map ${what}: ${j.judged} pixels judged, ${j.wrong} otherwise than the rule says, ${j.close} too close to say`);
    expect(j.judged).toBeGreaterThan(600_000);
    expect(j.close).toBeLessThan(2000);
    expect(j.wrong, j.first).toBe(0);
  });
}

test('the ground at each pixel has the colour and the light of the kinds of the nine cells about it, those of land alone', async ({ page }) => {
  const next = dice(9);
  const kinds = lots(next, GROUND_CLASSES);
  const made: Made = {
    wrapX: true,
    cx: 0.37,
    cy: 16.2,
    owner: new Array<number>(W * H).fill(1),
    controller: new Array<number>(W * H).fill(1),
    ground: { kinds, colours: Array.from({ length: GROUND_CLASSES }, () => Math.floor(next() * 0x1000000)), light: Array.from({ length: GROUND_CLASSES }, (_, t) => 0.7 + 0.025 * t) },
  };
  const j = judge(await picture(page, made), made, ground(made));
  console.log(`the ground: ${j.judged} pixels judged, ${j.wrong} otherwise than the rule says`);
  expect(j.judged).toBeGreaterThan(400_000);
  expect(j.wrong, j.first).toBe(0);
});
