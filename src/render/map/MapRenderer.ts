/**
 * WebGL2 strategic map renderer: owner/controller id textures (R16UI) + a 256×256 RGBA8
 * palette, drawn by one full-screen pass (see mapShader.ts). Dirty 64×64 tiles from
 * snapshots are uploaded with texSubImage2D, so the grid is never re-sent whole.
 */
import * as twgl from 'twgl.js';
import { splitCoord, type Camera } from '../camera';
import { TILE_PIXELS, TILE_ROWS, type FineShore } from '../../shared/fineShore';
import type { LandMask } from '../../shared/landMask';
import { LateProgram } from '../gl/lateProgram';
import { farShade, FRONT_NATIONS, groundUniform, warTable } from './ground';
import { MAP_FS, MAP_FS_GROUND, MAP_VS } from './mapShader';
import { zoomOf } from '../sizeScale';

export interface MapRendererOptions {
  wrapX: boolean;
  borderPx?: number;
  warp?: number;
  /** Metres to a cell (the hillshade's slopes: PLAN 2.8a). */
  cellM?: number;
  /** How much steeper than it is the ground is shaded: a cell is some 20 km, and the slope from one to the next is a few hundredths. */
  reliefScale?: number;
  /** The slope the small relief of mountains is shaded with (PLAN 2.8b); other ground by its `bump` (ground.ts). */
  bumpSlope?: number;
  /**
   * The largest texture to make, px (0: the GPU's own). Less than the GPU's, the view is drawn as
   * on a GPU that takes no more (tests: PLAN 7.1l9, `?maxTexture=`).
   */
  maxTexture?: number;
}

/**
 * Border width in CSS px for a zoom level: the base width at overview scales, growing with
 * sqrt(px per cell) up to 3.5 px at operational zoom. AoC's thick dark outlines are what make
 * nations readable (reference comparison, Phase 0 audit); a constant hairline reads weakly.
 */
export function borderWidthPx(base: number, scale: number): number {
  return Math.min(3.5, base * Math.max(1, Math.sqrt(scale / 2)));
}

/** How much of a border is there at a zoom: all of it from 1.5 px a cell in, none from 0.35 out, where a cell's border would be the whole cell. */
export function borderShare(scale: number): number {
  const t = Math.min(1, Math.max(0, (scale - 0.35) / 1.15));
  return t * t * (3 - 2 * t);
}

export class MapRenderer {
  readonly gl: WebGL2RenderingContext;
  readonly w: number;
  readonly h: number;
  private readonly program: LateProgram;
  /** The pass with the ground of T2 and T3 (PLAN 2.8): used while any of it shows. */
  private readonly groundProgram: LateProgram;
  private readonly owner: WebGLTexture;
  private readonly controller: WebGLTexture;
  private readonly paletteTex: WebGLTexture;
  readonly palette = new Uint8Array(256 * 256 * 4);
  private paletteDirty = true;
  private readonly vao: WebGLVertexArrayObject;
  opts: Required<MapRendererOptions>;
  /** Fine land coverage and terrain (PLAN 1.28b); 1×1 placeholders until the worker sends them. */
  private landTex: WebGLTexture;
  private terrainTex: WebGLTexture;
  private hasLand = false;
  private provinceTex: WebGLTexture;
  /** Sea zone per cell, and the holder of each zone (128 a row), for the sea-control mode (PLAN 4.7a). */
  private seaZoneTex: WebGLTexture;
  private seaHolderTex: WebGLTexture;
  private warTex: WebGLTexture;
  private shadeTex: WebGLTexture;
  private warKey = '';
  /** The air zones and who holds each one's air (PLAN 5.7c), as the sea's. */
  private airZoneTex: WebGLTexture;
  private airHolderTex: WebGLTexture;
  private unrestTex: WebGLTexture;
  /** Fallout by cell, 0..255 (PLAN 6.3c), the map's size; 1×1 of none until some falls. */
  private falloutTex: WebGLTexture;
  private terrainColors = new Float32Array(12 * 3);
  /** 0 = palette fills (political, alliances, puppets, …), 1 = terrain colours, 2 = unrest, 3 = sea control. */
  fillMode = 0;
  /** The land's height in metres, one texel a cell (PLAN 2.8a); a 1×1 placeholder until the worker sends it. */
  private elevationTex: WebGLTexture;
  private hasElevation = false;
  /** Whether the shades of T0 and T1 are drawn (ROADMAP R91): the sea's depth, the land's light, a fill's darker edge. Off: flat fills (tests that count a fill's pixels). */
  farShades = true;
  /** Whether the ground's relief is drawn where the zoom shows it (off: the map of T0 and T1 at every zoom). */
  relief = true;
  /** Whether the plains close in are drawn as fields (ROADMAP R440b). Off: the ground as it was (tests compare the two). */
  fields = true;
  private readonly ground = groundUniform();
  /**
   * The fine land mask (PLAN 2.9b): 32 of its pixels to a texel, in bands of rows, a layer of
   * a texture array each (PLAN 7.1l9); a 1×1 placeholder until it comes. Below its rows the coast's finer bits (ROADMAP R515; `setLandMask`).
   */
  private maskTex: WebGLTexture;
  private maskSize: [number, number] = [32, 1];
  /** Texels to a row of it, its rows to a band, and its bands. */
  private maskAcross = 1;
  private maskBand = 1;
  maskBands = 0;
  private hasMask = false;
  /** The row of `maskTex` at which the coast's finer bits begin; 0: there are none. */
  private shoreRow = 0;
  /** Whether the coast is drawn by its finer bits close in (ROADMAP R515). Off: by the mask's pixels, as from afar (tests compare the two). */
  fineShore = true;

  /** The ground of T2 and T3 is drawn where the zoom shows it: the switch is on and the land's height has come. */
  get groundOn(): boolean {
    return this.relief && this.hasElevation;
  }

  constructor(gl: WebGL2RenderingContext, w: number, h: number, opts: MapRendererOptions) {
    this.gl = gl;
    this.w = w;
    this.h = h;
    this.opts = { borderPx: 1.25, warp: 0.32, cellM: 20_000, reliefScale: 12, bumpSlope: 0.16, maxTexture: 0, ...opts };
    this.program = new LateProgram(gl, MAP_VS, MAP_FS);
    this.groundProgram = new LateProgram(gl, MAP_VS, MAP_FS_GROUND);
    this.owner = this.makeIdTexture();
    this.controller = this.makeIdTexture();
    this.paletteTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.paletteTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 256, 256);
    this.setFilter(gl.NEAREST);
    this.vao = gl.createVertexArray()!;
    this.landTex = this.makeTexture(gl.R8, gl.RED, gl.UNSIGNED_BYTE, 1, 1, new Uint8Array([0]), gl.LINEAR);
    this.terrainTex = this.makeTexture(gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE, 1, 1, new Uint8Array([0]), gl.NEAREST);
    this.provinceTex = this.makeTexture(gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, 1, 1, new Uint16Array([0]), gl.NEAREST);
    this.seaZoneTex = this.makeTexture(gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, 1, 1, new Uint16Array([0]), gl.NEAREST);
    this.seaHolderTex = this.makeTexture(gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, 1, 1, new Uint16Array([0]), gl.NEAREST);
    this.shadeTex = this.makeTexture(gl.RG8, gl.RG, gl.UNSIGNED_BYTE, 1, 1, new Uint8Array([128, 0]), gl.LINEAR);
    this.warTex = this.makeTexture(gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE, FRONT_NATIONS, FRONT_NATIONS, warTable([]), gl.NEAREST);
    this.airZoneTex = this.makeTexture(gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, 1, 1, new Uint16Array([0]), gl.NEAREST);
    this.airHolderTex = this.makeTexture(gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, 1, 1, new Uint16Array([0]), gl.NEAREST);
    this.unrestTex = this.makeTexture(gl.R8, gl.RED, gl.UNSIGNED_BYTE, 1, 1, new Uint8Array([0]), gl.NEAREST);
    this.falloutTex = this.makeTexture(gl.R8, gl.RED, gl.UNSIGNED_BYTE, 1, 1, new Uint8Array([0]), gl.NEAREST);
    this.elevationTex = this.makeTexture(gl.R16I, gl.RED_INTEGER, gl.SHORT, 1, 1, new Int16Array([0]), gl.NEAREST);
    this.maskTex = this.makeBands(1, 1, 1);
  }

  /** Whether the map of T0 and T1 can be drawn without waiting for its program to compile. */
  get ready(): boolean {
    return this.program.ready;
  }

  /** The largest texture made, px: the GPU's, or less (`maxTexture`). */
  get maxTexture(): number {
    const max = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number;
    return this.opts.maxTexture > 0 ? Math.min(max, this.opts.maxTexture) : max;
  }

  /**
   * The fine land mask, for the coast of T2 and T3 (PLAN 2.9b). Its bits go to the GPU as they
   * are, 32 to a texel: 512 × 8192 for the Earth's. In bands of rows, as many as it takes
   * for a band to fit the GPU's largest texture (PLAN 7.1l9: a GPU of 4096 drew the coarse coast
   * at T2 and T3, and nothing said so); WebGL2's least is 2048. Returns false, and
   * the coast stays the coverage's, when not even a band fits.
   *
   * With `shore`, the coast's finer bits (ROADMAP R515), in the same texture below the mask's rows, as the pass has the sixteen
   * textures a GPU need have and no room for more: first which tile holds a place's bits, the numbers of a row of tiles in as
   * many of its rows as they take, then the tiles' own rows, a tile beside the other.
   */
  setLandMask(mask: LandMask, shore?: FineShore): boolean {
    const gl = this.gl;
    const across = Math.ceil(mask.w / 32);
    const perTiles = shore ? Math.ceil(shore.tw / across) : 0;
    const tiles = shore ? shore.rows.length / TILE_ROWS : 0;
    const rows = mask.h + (shore ? shore.th * perTiles + Math.ceil(tiles / across) * TILE_ROWS : 0);
    const bands = Math.ceil(rows / this.maxTexture);
    const band = Math.ceil(rows / bands);
    if (mask.w % TILE_PIXELS !== 0 || across > this.maxTexture || bands > (gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) as number) || mask.w % this.w !== 0) return false;
    gl.deleteTexture(this.maskTex);
    this.maskTex = this.makeBands(across, band, bands);
    /** Rows of the texture from `from` on, `across` texels each, over as many bands as they reach. */
    const send = (from: number, data: Uint32Array): void => {
      for (let r = 0, n = data.length / across; r < n; ) {
        const at = (from + r) % band;
        const k = Math.min(n - r, band - at);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, at, Math.floor((from + r) / band), across, k, 1, gl.RED_INTEGER, gl.UNSIGNED_INT, data, r * across);
        r += k;
      }
    };
    send(0, wordsOf(mask, across));
    if (shore) {
      const which = new Uint32Array(across * perTiles * shore.th);
      for (let t = 0; t < shore.th; t++) which.set(shore.which.subarray(t * shore.tw, (t + 1) * shore.tw), t * perTiles * across);
      send(mask.h, which);
      // The tiles stand side by side, so a row of the texture is of as many tiles as it is wide.
      const lines = new Uint32Array(Math.ceil(tiles / across) * TILE_ROWS * across);
      for (let i = 0; i < tiles; i++) for (let y = 0, at = Math.floor(i / across) * TILE_ROWS * across + (i % across); y < TILE_ROWS; y++, at += across) lines[at] = shore.rows[i * TILE_ROWS + y]!;
      send(mask.h + which.length / across, lines);
    }
    this.maskSize = [mask.w, mask.h];
    this.maskAcross = across;
    this.maskBand = band;
    this.maskBands = bands;
    this.shoreRow = shore ? mask.h : 0;
    this.hasMask = true;
    return true;
  }

  /** An empty R32UI texture array of `layers` layers of `w` × `h`, left bound. */
  private makeBands(w: number, h: number, layers: number): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R32UI, w, h, layers);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, gl.NEAREST);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** The land's height (metres, one value a cell: `w` × `h` must be the map's size). */
  setElevation(w: number, h: number, data: Int16Array): void {
    if (w !== this.w || h !== this.h) throw new Error(`elevation ${w}×${h} for a map of ${this.w}×${this.h}`);
    this.gl.deleteTexture(this.elevationTex);
    this.elevationTex = this.makeTexture(this.gl.R16I, this.gl.RED_INTEGER, this.gl.SHORT, w, h, data, this.gl.NEAREST);
    this.hasElevation = true;
    // The shades of T0 and T1 (ROADMAP R91): made once from the heights, read with one lookup a pixel.
    this.gl.deleteTexture(this.shadeTex);
    this.shadeTex = this.makeTexture(this.gl.RG8, this.gl.RG, this.gl.UNSIGNED_BYTE, w, h, farShade(w, h, data, this.opts.cellM, this.opts.wrapX), this.gl.LINEAR);
    if (this.opts.wrapX) this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.REPEAT);
  }

  /** Province per cell (map size) for the revolts mode (PLAN 1.30b). */
  setProvinces(w: number, h: number, data: Uint16Array): void {
    this.gl.deleteTexture(this.provinceTex);
    this.provinceTex = this.makeTexture(this.gl.R16UI, this.gl.RED_INTEGER, this.gl.UNSIGNED_SHORT, w, h, data, this.gl.NEAREST);
  }

  /** Sea zone per cell (map size; 0 = none) for the sea-control mode (PLAN 4.7a). */
  setSeaZones(w: number, h: number, data: Uint16Array): void {
    this.gl.deleteTexture(this.seaZoneTex);
    this.seaZoneTex = this.makeTexture(this.gl.R16UI, this.gl.RED_INTEGER, this.gl.UNSIGNED_SHORT, w, h, data, this.gl.NEAREST);
  }

  /** The nation that holds each sea zone (0 = none), by zone, laid out 128 per row. */
  setSeaHolders(holder: Uint16Array): void {
    const rows = Math.max(1, Math.ceil(holder.length / 128));
    const data = new Uint16Array(rows * 128);
    data.set(holder);
    this.gl.deleteTexture(this.seaHolderTex);
    this.seaHolderTex = this.makeTexture(this.gl.R16UI, this.gl.RED_INTEGER, this.gl.UNSIGNED_SHORT, 128, rows, data, this.gl.NEAREST);
  }

  /**
   * The pairs of nations at war (`a0, b0, a1, b1, …`; ROADMAP R90a): the borders between what they hold are fronts.
   * True when they are not the pairs set last (the map is to be drawn again).
   */
  setWars(pairs: ArrayLike<number>): boolean {
    const key = Array.from(pairs).join(',');
    if (key === this.warKey) return false;
    this.warKey = key;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.warTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FRONT_NATIONS, FRONT_NATIONS, gl.RED_INTEGER, gl.UNSIGNED_BYTE, warTable(pairs));
    return true;
  }

  /** Air zone per cell (map size; 0 = none) for the air-superiority mode (PLAN 5.7c). */
  setAirZones(w: number, h: number, data: Uint16Array): void {
    this.gl.deleteTexture(this.airZoneTex);
    this.airZoneTex = this.makeTexture(this.gl.R16UI, this.gl.RED_INTEGER, this.gl.UNSIGNED_SHORT, w, h, data, this.gl.NEAREST);
  }

  /** Who holds each air zone's air (0 = none, `AIR_CONTESTED`), by zone, laid out 128 per row. */
  setAirHolders(holder: Uint16Array): void {
    const rows = Math.max(1, Math.ceil(holder.length / 128));
    const data = new Uint16Array(rows * 128);
    data.set(holder);
    this.gl.deleteTexture(this.airHolderTex);
    this.airHolderTex = this.makeTexture(this.gl.R16UI, this.gl.RED_INTEGER, this.gl.UNSIGNED_SHORT, 128, rows, data, this.gl.NEAREST);
  }

  /** Unrest per province id (0..100), laid out 128 per row. */
  /** Fallout for its map mode (PLAN 6.3c): `cells` of a map `w` × `h` at `levels` (× 255); the rest clean. */
  setFallout(w: number, h: number, cells: Uint32Array, levels: Uint8Array): void {
    this.gl.deleteTexture(this.falloutTex);
    if (cells.length === 0) {
      this.falloutTex = this.makeTexture(this.gl.R8, this.gl.RED, this.gl.UNSIGNED_BYTE, 1, 1, new Uint8Array([0]), this.gl.NEAREST);
      this.falloutSize = [1, 1];
      return;
    }
    const data = new Uint8Array(w * h);
    for (let i = 0; i < cells.length; i++) data[cells[i]!] = levels[i]!;
    this.falloutTex = this.makeTexture(this.gl.R8, this.gl.RED, this.gl.UNSIGNED_BYTE, w, h, data, this.gl.NEAREST);
    this.falloutSize = [w, h];
  }
  private falloutSize: [number, number] = [1, 1];

  setUnrest(unrest: Uint8Array): void {
    const rows = Math.max(1, Math.ceil(unrest.length / 128));
    const data = new Uint8Array(rows * 128);
    for (let i = 0; i < unrest.length; i++) data[i] = Math.round((Math.min(100, unrest[i]!) * 255) / 100);
    this.gl.deleteTexture(this.unrestTex);
    this.unrestTex = this.makeTexture(this.gl.R8, this.gl.RED, this.gl.UNSIGNED_BYTE, 128, rows, data, this.gl.NEAREST);
  }

  private makeTexture(internal: number, format: number, type: number, w: number, h: number, data: ArrayBufferView, filter: number): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    this.setFilter(filter);
    return t;
  }

  /** Fine land coverage (0..255 land fraction per texel) for the coastline. */
  /** Uses (true) or ignores (false) the fine land coverage; off, coasts follow the cells. */
  useLand(on: boolean): void {
    this.hasLand = on && this.landLoaded;
  }

  private landLoaded = false;
  private hasTerrain = false;

  setLand(w: number, h: number, data: Uint8Array): void {
    this.landLoaded = true;
    this.gl.deleteTexture(this.landTex);
    this.landTex = this.makeTexture(this.gl.R8, this.gl.RED, this.gl.UNSIGNED_BYTE, w, h, data, this.gl.LINEAR);
    this.hasLand = true;
  }

  /** Terrain class per cell (w × h = map size) and colours per class (0xRRGGBB). */
  setTerrain(w: number, h: number, data: Uint8Array, colors: readonly number[]): void {
    this.gl.deleteTexture(this.terrainTex);
    this.terrainTex = this.makeTexture(this.gl.R8UI, this.gl.RED_INTEGER, this.gl.UNSIGNED_BYTE, w, h, data, this.gl.NEAREST);
    this.hasTerrain = true;
    colors.slice(0, 12).forEach((c, i) => {
      this.terrainColors[i * 3] = ((c >> 16) & 255) / 255;
      this.terrainColors[i * 3 + 1] = ((c >> 8) & 255) / 255;
      this.terrainColors[i * 3 + 2] = (c & 255) / 255;
    });
  }

  private setFilter(mode: number): void {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private makeIdTexture(): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16UI, this.w, this.h);
    this.setFilter(gl.NEAREST); // integer textures must not be filtered
    return t;
  }

  /** Sets the colour of id (0 = water / unowned). */
  setColor(id: number, rgb: number): void {
    const o = id * 4;
    this.palette[o] = (rgb >> 16) & 255;
    this.palette[o + 1] = (rgb >> 8) & 255;
    this.palette[o + 2] = rgb & 255;
    this.palette[o + 3] = 255;
    this.paletteDirty = true;
  }

  /** Uploads a full owner/controller grid (w·h each, row-major). */
  setGrid(owner: Uint16Array, controller: Uint16Array): void {
    this.uploadRect(this.owner, 0, 0, this.w, this.h, owner);
    this.uploadRect(this.controller, 0, 0, this.w, this.h, controller);
  }

  /**
   * Uploads one dirty tile. `owner`/`controller` hold `size²` cells per tile (snapshot layout),
   * starting at element `offset`; parts past the map edge are clipped.
   */
  updateTile(tx: number, ty: number, size: number, owner: Uint16Array, controller: Uint16Array, offset: number): void {
    const x0 = tx * size;
    const y0 = ty * size;
    const tw = Math.min(size, this.w - x0);
    const th = Math.min(size, this.h - y0);
    if (tw <= 0 || th <= 0) return;
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, size);
    this.uploadRect(this.owner, x0, y0, tw, th, owner.subarray(offset, offset + size * size));
    this.uploadRect(this.controller, x0, y0, tw, th, controller.subarray(offset, offset + size * size));
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
  }

  private uploadRect(tex: WebGLTexture, x: number, y: number, w: number, h: number, data: Uint16Array): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED_INTEGER, gl.UNSIGNED_SHORT, data);
  }

  /**
   * `detail`: how much of the ground of T2 and T3 shows, 0–1 (the share of the T1 → T2 handover:
   * the ground comes with the sprites). At 0 the pass is the one of T0 and T1.
   */
  draw(cam: Camera, dpr: number, detail = 0): void {
    const gl = this.gl;
    if (this.paletteDirty) {
      gl.bindTexture(gl.TEXTURE_2D, this.paletteTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, this.palette);
      this.paletteDirty = false;
    }
    const [cxi, cxf] = splitCoord(cam.cx);
    const [cyi, cyf] = splitCoord(cam.cy);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    // The ground has a pass of its own: where none of it shows, the map is drawn by the pass of T0 and T1.
    const share = this.groundOn ? detail : 0;
    // The fine mask's coast at T1 too (PLAN 4.7g): from a mask pixel a device pixel on screen, all
    // of it at two, in the pass of T0 and T1 (no ground's noise) or in the ground's.
    // Whether or not the ground is on: the coast of a place is one at a zoom.
    const fine = this.hasMask && this.hasLand ? fineCoastShare((cam.scale * dpr * this.w) / this.maskSize[0]) : 0;
    const program = (share > 0 ? this.groundProgram : this.program).info;
    gl.useProgram(program.program);
    twgl.setUniforms(program, {
      uOwner: this.owner,
      uController: this.controller,
      uPalette: this.paletteTex,
      uMapSize: [this.w, this.h],
      uCenterCell: [cxi, cyi],
      uCenterFrac: [cxf, cyf],
      uScale: cam.scale * dpr,
      uViewport: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      uDpr: dpr,
      uWrapX: this.opts.wrapX ? 1 : 0,
      uBorderPx: borderWidthPx(this.opts.borderPx, zoomOf(cam.scale)),
      uBorderShare: borderShare(zoomOf(cam.scale)),
      uWarp: this.opts.warp,
      uLand: this.landTex,
      uHasLand: this.hasLand ? 1 : 0,
      uHasTerrain: this.hasTerrain ? 1 : 0,
      uTerrain: this.terrainTex,
      uMode: this.fillMode,
      uProvince: this.provinceTex,
      uUnrest: this.unrestTex,
      uFallout: this.falloutTex,
      uFalloutSize: this.falloutSize,
      uSeaZone: this.seaZoneTex,
      uSeaHolder: this.seaHolderTex,
      uWar: this.warTex,
      uShade: this.shadeTex,
      uFar: this.farShades && this.hasElevation ? 1 : 0,
      uAirZone: this.airZoneTex,
      uAirHolder: this.airHolderTex,
      uTerrainCol: this.terrainColors,
      uElevation: this.elevationTex,
      uDetail: share,
      uCellM: this.opts.cellM,
      uRelief: this.opts.reliefScale,
      uGround: this.ground,
      uBump: this.opts.bumpSlope,
      uFields: this.fields ? 1 : 0,
      uMask: this.maskTex,
      uHasMask: this.hasMask ? 1 : 0,
      uMaskSize: this.maskSize,
      uMaskAcross: this.maskAcross,
      uMaskBand: this.maskBand,
      uMaskPerCell: this.maskSize[0] / this.w,
      uFine: fine,
      uFour: 4,
      uShoreRow: this.shoreRow,
      uShore: this.fineShore && this.shoreRow > 0 ? fineShoreShare((cam.scale * dpr * this.w) / this.maskSize[0]) : 0,
    });
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    const gl = this.gl;
    gl.deleteTexture(this.owner);
    gl.deleteTexture(this.controller);
    gl.deleteTexture(this.paletteTex);
    gl.deleteTexture(this.landTex);
    gl.deleteTexture(this.terrainTex);
    gl.deleteTexture(this.provinceTex);
    gl.deleteTexture(this.unrestTex);
    gl.deleteTexture(this.falloutTex);
    gl.deleteTexture(this.seaZoneTex);
    gl.deleteTexture(this.seaHolderTex);
    gl.deleteTexture(this.warTex);
    gl.deleteTexture(this.shadeTex);
    gl.deleteTexture(this.airZoneTex);
    gl.deleteTexture(this.airHolderTex);
    gl.deleteTexture(this.elevationTex);
    gl.deleteTexture(this.maskTex);
    gl.deleteVertexArray(this.vao);
    this.program.dispose();
    this.groundProgram.dispose();
  }
}

/** The mask's rows as numbers of 32 bits, `across` to a row, the first pixel the lowest bit: its own bytes where its rows are of whole ones. */
function wordsOf(mask: LandMask, across: number): Uint32Array {
  const bytes = mask.w / 8;
  if (bytes === across * 4 && mask.bits.byteOffset % 4 === 0) return new Uint32Array(mask.bits.buffer, mask.bits.byteOffset, across * mask.h);
  const out = new Uint8Array(across * 4 * mask.h);
  for (let y = 0; y < mask.h; y++) out.set(mask.bits.subarray(y * bytes, (y + 1) * bytes), y * across * 4);
  return new Uint32Array(out.buffer);
}

/**
 * How much of the coast's curve is that of its finer bits at `pxPerMaskPx` device px to a mask pixel (ROADMAP R515): none under 1.6, where a finer pixel is under half
 * a pixel on screen and its curve too narrow to be drawn smooth, all of it from 3 (800 m/px; a smoothstep between).
 */
export function fineShoreShare(pxPerMaskPx: number): number {
  const t = Math.min(1, Math.max(0, (pxPerMaskPx - 1.6) / 1.4));
  return t * t * (3 - 2 * t);
}

/**
 * How much of the coast is the fine mask's at `pxPerMaskPx` device px to a mask pixel (PLAN 4.7g):
 * none under one, all from two (a smoothstep between); at T2 and T3 the ground's share is 1 anyway.
 */
export function fineCoastShare(pxPerMaskPx: number): number {
  const t = Math.min(1, Math.max(0, pxPerMaskPx - 1));
  return t * t * (3 - 2 * t);
}
