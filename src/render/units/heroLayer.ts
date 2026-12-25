/**
 * The heroes' pictures over the sprite layers (ROADMAP R288): a few textured quads a frame, one a hero in the view,
 * built on the CPU (there are 14 heroes in a world). The element layer still has each hero's instance: in the
 * countryball look that is its crew's ball, drawn between this layer's two passes.
 *
 * From the side (R288a): the picture of `heroArt.ts`, upright, turned to the side its hero faces. What of it lies
 * above the cut (`SIDE_CUT` under the ball's middle) is drawn before the balls and the rest after them, so the ball
 * sits in its turret or hull as a ship's ball sits in its hull prop.
 *
 * From above (R288b), the classic look: the picture turned to its hero's facing in its nation's tint (no darker than
 * `heroTopTint`'s floor, R332), in place of the
 * hero's sprite (which the sprite program leaves out, `HeroPass.others`), its main turret a second quad about its ring.
 */
import * as twgl from 'twgl.js';
import { LateProgram } from '../gl/lateProgram';
import { HERO_KINDS, heroSideCanvas, heroTopCanvas, SIDE_BALL_R, SIDE_CUT, SIDE_H, SIDE_PX, SIDE_W, sideAnchor, sideMuzzle, TOP_H, TOP_PX, TOP_W, topMuzzle, topRing } from './heroArt';
import { ATLAS_FRAME } from './atlas';
import { BALL_R } from './ballShader';
export { HERO_TOP_BRIGHT, heroTopTint } from './heroTint';

/** A hero's picture in a frame. */
export interface HeroSprite {
  /** Its picture's number (`heroKindOf`). */
  kind: number;
  /** Its ball's middle, device px from the view's middle, y down. */
  x: number;
  y: number;
  /** The side of its ball's sprite, device px (the ball's own rule: `MapView.elementBallPx`). */
  ballPx: number;
  /** Whether it faces east (the balls' rule: cos of its facing ≥ 0). */
  right: boolean;
  /** Its formation, and which copy of a looping map this one is (the place of its shift among the frame's). */
  formation: number;
  copy: number;
}

/** The side pictures' sheet: SIDE_COLS a row, each picture with GUTTER clear px about it (the small mip levels mix a cell's edge with its neighbour's). */
const SIDE_COLS = 2;
const GUTTER = 16;
const PICTURE_W = SIDE_W * SIDE_PX;
const PICTURE_H = SIDE_H * SIDE_PX;
const CELL_W = PICTURE_W + 2 * GUTTER;
const CELL_H = PICTURE_H + 2 * GUTTER;

/**
 * The box of hero `s`'s side picture on the screen, device px from the view's middle: its left, top, right and
 * bottom, and the y of its cut (tests, and the layer's own quads).
 */
export function heroSideBox(s: HeroSprite): { x0: number; y0: number; x1: number; y1: number; cut: number } {
  const [ax, ay] = sideAnchor(s.kind);
  // The ball's radius is BALL_R of half its sprite's side.
  const px = (BALL_R * 0.5 * s.ballPx) / SIDE_BALL_R;
  const ahead = (SIDE_W - ax) * px;
  const behind = ax * px;
  return {
    x0: s.x - (s.right ? behind : ahead),
    x1: s.x + (s.right ? ahead : behind),
    y0: s.y - ay * px,
    y1: s.y + (SIDE_H - ay) * px,
    cut: s.y + SIDE_CUT * SIDE_BALL_R * px,
  };
}

/**
 * Where hero `s`'s main gun ends in its side view (ROADMAP R337, the balls look), device px from the view's middle as
 * `s` is, by `heroSideBox`'s rule; null for a hero with no main gun (a ship).
 */
export function heroSideMuzzle(s: HeroSprite): readonly [number, number] | null {
  const m = sideMuzzle(s.kind);
  if (!m) return null;
  const [ax, ay] = sideAnchor(s.kind);
  const px = (BALL_R * 0.5 * s.ballPx) / SIDE_BALL_R;
  return [s.x + (s.right ? 1 : -1) * (m[0] - ax) * px, s.y + (m[1] - ay) * px];
}

/** A hero's picture from above in a frame (the classic look). */
export interface HeroTop {
  kind: number;
  /** Its middle, device px from the view's middle, y down. */
  x: number;
  y: number;
  /** The side its sprite would have, device px (the sprite program's rule, HERO_SCALE in it): the picture is TOP_W / 64 of it wide. */
  sidePx: number;
  /** Its facing, and where its main turret points, radians (+x east, y down). */
  facing: number;
  aim: number;
  /** Its nation's tint through `heroTopTint` (R332), 0–1, and its opacity. */
  tint: readonly [number, number, number];
  alpha: number;
  formation: number;
  copy: number;
}

/** The pictures from above: a hull and a turret a row, each with GUTTER about it. */
const TOP_PICTURE_W = TOP_W * TOP_PX;
const TOP_PICTURE_H = TOP_H * TOP_PX;
const TOP_CELL_W = TOP_PICTURE_W + 2 * GUTTER;
const TOP_CELL_H = TOP_PICTURE_H + 2 * GUTTER;

/** Half the length and half the width of hero `s`'s picture from above on the screen, device px. */
export function heroTopHalf(s: { sidePx: number }): readonly [number, number] {
  const px = s.sidePx / ATLAS_FRAME;
  return [(TOP_W / 2) * px, (TOP_H / 2) * px];
}

/**
 * Where hero `s`'s main gun ends on the screen (ROADMAP R337), device px from the view's middle as `s` is, by the
 * quads' own rule (`drawTop`): the hull turned to its facing, the turret about its ring to its aim. Null for a hero
 * with no main gun (a ship).
 */
export function heroTopMuzzle(s: Pick<HeroTop, 'kind' | 'x' | 'y' | 'sidePx' | 'facing' | 'aim'>): readonly [number, number] | null {
  const m = topMuzzle(s.kind);
  if (!m) return null;
  const px = s.sidePx / ATLAS_FRAME;
  const turn = (x: number, y: number, a: number, [dx, dy]: readonly [number, number]): [number, number] => [x + (Math.cos(a) * dx - Math.sin(a) * dy) * px, y + (Math.sin(a) * dx + Math.cos(a) * dy) * px];
  if (!m.turret) return turn(s.x, s.y, s.facing, m.at);
  const [rx, ry] = turn(s.x, s.y, s.facing, topRing(s.kind)!);
  return turn(rx, ry, s.aim, m.at);
}

const VS = `#version 300 es
precision highp float;
in vec2 aPos;
in vec2 aUv;
in vec4 aTint;   // a tint and an opacity; the tint's red under 0 for a picture drawn in its own colours
out vec2 vUv;
out vec4 vTint;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
  vUv = aUv;
  vTint = aTint;
}
`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uAlpha;
in vec2 vUv;
in vec4 vTint;
out vec4 outColor;
void main() {
  // Premultiplied, as the sprites' atlas is. A picture from above is in two parts, as a ship's frame is: red what the
  // tint colours, green its marks.
  vec4 t = texture(uTex, vUv);
  vec3 c = vTint.r < 0.0 ? t.rgb : t.r * vTint.rgb + vec3(t.g);
  outColor = vec4(c, t.a) * (vTint.a * uAlpha);
  if (outColor.a < 0.02) discard;
}
`;

/** Floats a vertex: its place in clip space, its place in the sheet, its tint and opacity. */
const VERTEX = 8;

export class HeroLayer {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: LateProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private side: WebGLTexture | null = null;
  private data = new Float32Array(0);

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.program = new LateProgram(gl, VS, FS, { aPos: 0, aUv: 1, aTint: 2 });
    this.vao = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, VERTEX * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, VERTEX * 4, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, VERTEX * 4, 16);
    gl.bindVertexArray(null);
  }

  /** The side pictures' sheet, made the first time a hero is drawn from the side. */
  private sideTexture(): WebGLTexture {
    if (this.side) return this.side;
    const sheet = document.createElement('canvas');
    sheet.width = CELL_W * SIDE_COLS;
    sheet.height = CELL_H * Math.ceil(HERO_KINDS.length / SIDE_COLS);
    const g = sheet.getContext('2d')!;
    for (let k = 0; k < HERO_KINDS.length; k++) g.drawImage(heroSideCanvas(k), (k % SIDE_COLS) * CELL_W + GUTTER, Math.floor(k / SIDE_COLS) * CELL_H + GUTTER);
    const gl = this.gl;
    this.side = twgl.createTexture(gl, { src: sheet, min: gl.LINEAR_MIPMAP_LINEAR, mag: gl.LINEAR, wrap: gl.CLAMP_TO_EDGE, premultiplyAlpha: 1 });
    return this.side;
  }

  /**
   * Draws the side pictures of `heroes`: with `front` what lies below each one's cut (over its ball), else what lies
   * above it (behind its ball). `alpha`: the layer's opacity.
   */
  drawSide(heroes: readonly HeroSprite[], front: boolean, alpha: number): void {
    if (heroes.length === 0 || alpha <= 0) return;
    const gl = this.gl;
    const need = heroes.length * 6 * VERTEX;
    if (this.data.length < need) this.data = new Float32Array(need);
    const d = this.data;
    const [vw, vh] = [gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2];
    const [sheetW, sheetH] = [CELL_W * SIDE_COLS, CELL_H * Math.ceil(HERO_KINDS.length / SIDE_COLS)];
    let o = 0;
    for (const s of heroes) {
      const b = heroSideBox(s);
      // The picture's rows from v0 to v1 of its cell, on the screen from ya to yb.
      const cutV = (b.cut - b.y0) / (b.y1 - b.y0);
      const [ya, yb, va, vb] = front ? [b.cut, b.y1, cutV, 1] : [b.y0, b.cut, 0, cutV];
      const col = s.kind % SIDE_COLS;
      const row = Math.floor(s.kind / SIDE_COLS);
      // Facing west, the picture is mirrored: its cell's left edge is on the screen's right.
      const [left, top] = [col * CELL_W + GUTTER, row * CELL_H + GUTTER];
      const [ua, ub] = s.right ? [left / sheetW, (left + PICTURE_W) / sheetW] : [(left + PICTURE_W) / sheetW, left / sheetW];
      const [ta, tb] = [(top + va * PICTURE_H) / sheetH, (top + vb * PICTURE_H) / sheetH];
      const [xa, xb] = [b.x0 / vw, b.x1 / vw];
      const [pa, pb] = [-ya / vh, -yb / vh];
      for (const [x, y, u, v] of [[xa, pa, ua, ta], [xb, pa, ub, ta], [xa, pb, ua, tb], [xb, pa, ub, ta], [xb, pb, ub, tb], [xa, pb, ua, tb]] as const) {
        d[o++] = x;
        d[o++] = y;
        d[o++] = u;
        d[o++] = v;
        // Its own colours.
        d[o++] = -1;
        d[o++] = 0;
        d[o++] = 0;
        d[o++] = 1;
      }
    }
    this.flush(this.sideTexture(), o, alpha);
  }

  /** Draws the first `o` floats of the vertex data from sheet `tex`. */
  private flush(tex: WebGLTexture, o: number, alpha: number): void {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const program = this.program.info;
    gl.useProgram(program.program);
    twgl.setUniforms(program, { uTex: tex, uAlpha: alpha });
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, o), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, o / VERTEX);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  /** The sheet of the pictures from above, made the first time a hero is drawn so: a row a hero, its hull and its turret. */
  private topTexture(): WebGLTexture {
    if (this.top) return this.top;
    const sheet = document.createElement('canvas');
    sheet.width = TOP_CELL_W * 2;
    sheet.height = TOP_CELL_H * HERO_KINDS.length;
    const g = sheet.getContext('2d')!;
    for (let k = 0; k < HERO_KINDS.length; k++) {
      g.drawImage(heroTopCanvas(k, false), GUTTER, k * TOP_CELL_H + GUTTER);
      if (topRing(k)) g.drawImage(heroTopCanvas(k, true), TOP_CELL_W + GUTTER, k * TOP_CELL_H + GUTTER);
    }
    const gl = this.gl;
    this.top = twgl.createTexture(gl, { src: sheet, min: gl.LINEAR_MIPMAP_LINEAR, mag: gl.LINEAR, wrap: gl.CLAMP_TO_EDGE, premultiplyAlpha: 1 });
    return this.top;
  }
  private top: WebGLTexture | null = null;

  /** Draws the pictures of `heroes` from above (the classic look): each hull turned to its facing, then its turret to its aim. */
  drawTop(heroes: readonly HeroTop[], alpha: number): void {
    if (heroes.length === 0 || alpha <= 0) return;
    const gl = this.gl;
    const need = heroes.length * 2 * 6 * VERTEX;
    if (this.data.length < need) this.data = new Float32Array(need);
    const d = this.data;
    const [vw, vh] = [gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2];
    const [sheetW, sheetH] = [TOP_CELL_W * 2, TOP_CELL_H * HERO_KINDS.length];
    let o = 0;
    // A picture's quad about (cx, cy), turned by `angle`: column `col` of its hero's row.
    const quad = (s: HeroTop, col: number, cx: number, cy: number, angle: number): void => {
      const [hx, hy] = heroTopHalf(s);
      const [c, sn] = [Math.cos(angle), Math.sin(angle)];
      const [left, top] = [col * TOP_CELL_W + GUTTER, s.kind * TOP_CELL_H + GUTTER];
      const corner = (ex: number, ey: number): [number, number, number, number] => [
        (cx + c * ex * hx - sn * ey * hy) / vw,
        -(cy + sn * ex * hx + c * ey * hy) / vh,
        (left + ((ex + 1) / 2) * TOP_PICTURE_W) / sheetW,
        (top + ((ey + 1) / 2) * TOP_PICTURE_H) / sheetH,
      ];
      const [a, b, e, f] = [corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1)];
      for (const v of [a, b, e, b, f, e]) {
        d[o++] = v[0];
        d[o++] = v[1];
        d[o++] = v[2];
        d[o++] = v[3];
        d[o++] = s.tint[0];
        d[o++] = s.tint[1];
        d[o++] = s.tint[2];
        d[o++] = s.alpha;
      }
    };
    for (const s of heroes) quad(s, 0, s.x, s.y, s.facing);
    // The turrets over every hull.
    for (const s of heroes) {
      const ring = topRing(s.kind);
      if (!ring) continue;
      const px = s.sidePx / ATLAS_FRAME;
      const [c, sn] = [Math.cos(s.facing), Math.sin(s.facing)];
      quad(s, 1, s.x + (c * ring[0] - sn * ring[1]) * px, s.y + (sn * ring[0] + c * ring[1]) * px, s.aim);
    }
    this.flush(this.topTexture(), o, alpha);
  }
}
