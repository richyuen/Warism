/**
 * The heroes' pictures over the sprite layers (ROADMAP R288): a few textured quads a frame, one a hero in the view,
 * built on the CPU (there are 14 heroes in a world). The element layer still has each hero's instance: in the
 * countryball look that is its crew's ball, drawn between this layer's two passes.
 *
 * From the side (R288a): the picture of `heroArt.ts`, upright, turned to the side its hero faces. What of it lies
 * above the cut (`SIDE_CUT` under the ball's middle) is drawn before the balls and the rest after them, so the ball
 * sits in its turret or hull as a ship's ball sits in its hull prop.
 */
import * as twgl from 'twgl.js';
import { HERO_KINDS, heroSideCanvas, SIDE_BALL_R, SIDE_CUT, SIDE_H, SIDE_PX, SIDE_W, sideAnchor } from './heroArt';
import { BALL_R } from './ballShader';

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

const VS = `#version 300 es
precision highp float;
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
  vUv = aUv;
}
`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uAlpha;
in vec2 vUv;
out vec4 outColor;
void main() {
  // Premultiplied, as the sprites' atlas is.
  outColor = texture(uTex, vUv) * uAlpha;
  if (outColor.a < 0.02) discard;
}
`;

/** Floats a vertex: its place in clip space and its place in the sheet. */
const VERTEX = 4;

export class HeroLayer {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: twgl.ProgramInfo;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private side: WebGLTexture | null = null;
  private data = new Float32Array(0);

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.program = twgl.createProgramInfo(gl, [VS, FS], { attribLocations: { aPos: 0, aUv: 1 } });
    this.vao = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, VERTEX * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, VERTEX * 4, 8);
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
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.program.program);
    twgl.setUniforms(this.program, { uTex: this.sideTexture(), uAlpha: alpha });
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, o), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, o / VERTEX);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
}
