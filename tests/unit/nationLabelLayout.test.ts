import { describe, expect, it } from 'vitest';
import { AHEAD_FILL, ATLAS_PAGES, ATLAS_PX, drawNationLabels, EDGE, GLYPHS_A_FRAME, GlyphSprites, PHONE_GLYPHS_A_FRAME, ladderStepPx, heldLadderPx, nationNameKey, fadeNationLabels, ladderPx, layoutNationLabels, LIGHT_NATION, luminance, MIN_PX, NAME_SHADE, nameInk, PAGE_PX, TRACKING, type NameState, type PlacedNationLabel } from '../../src/render/labels/nationLabels';
import { FADE_MS, SwitchBank, ZOOM_HYSTERESIS } from '../../src/render/timing';
import { LABEL_STRIDE } from '../../src/shared/nationLabels';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// PLAN 2.7e: the curved nation names as states. The layout is pure: it says what is wanted at a
// zoom, told by the view what is on and what still fades out. (That names are sized by area,
// curved and free of overlaps on the 1938 map is in tests/e2e/labels1938.spec.ts; the fades in
// tests/e2e/labelFades1938.spec.ts.)

const GEO = { w: 400, h: 200, kmPerCell: 100, wrapX: false };
const VW = 800;
const VH = 400;
/** A text is as wide as its letters × 0.6 of the font size. */
const measure = (text: string, px: number): number => text.length * px * 0.6;

/** Labels: [id, x0, y0, cx, cy, x2, y2, length, thickness, area], straight and level. */
function labels(list: readonly { id: number; x: number; y: number; length: number; thickness: number; area: number }[]): Float64Array {
  const out = new Float64Array(list.length * LABEL_STRIDE);
  list.forEach((l, i) => out.set([l.id, l.x - l.length / 2, l.y, l.x, l.y, l.x + l.length / 2, l.y, l.length, l.thickness, l.area], i * LABEL_STRIDE));
  return out;
}
// One name alone: 20 cells long, 3 thick. Its size is 2 × thickness × scale = 6 px per px/cell.
const ALONE = labels([{ id: 7, x: 200, y: 100, length: 20, thickness: 3, area: 60 }]);
const cam = (scale: number): { cx: number; cy: number; scale: number } => ({ cx: 200, cy: 100, scale });
const lay = (data: Float64Array, names: string[], scale: number, state?: NameState): ReturnType<typeof layoutNationLabels> => layoutNationLabels(data, names, cam(scale), GEO, VW, VH, measure, state);
const IN = MIN_PX / 6; // px per cell at which the name is 9 px

describe('nation names at rest', () => {
  it('a name is there from MIN_PX on, in full', () => {
    expect(lay(ALONE, ['Xy'], IN * 0.999)).toEqual([]);
    const [l] = lay(ALONE, ['Xy'], IN * 1.001);
    expect(l).toMatchObject({ id: 7, text: 'Xy', alpha: 1 });
    expect(l!.fontPx).toBeCloseTo(MIN_PX * 1.001, 9);
    expect(l!.glyphs).toHaveLength(2);
  });

  it('of two names in each other\'s way the one of the larger area is placed', () => {
    const two = labels([{ id: 1, x: 200, y: 100, length: 20, thickness: 3, area: 10 }, { id: 2, x: 201, y: 100, length: 20, thickness: 3, area: 90 }]);
    expect(lay(two, ['Small', 'Large'], 3).map((l) => l.text)).toEqual(['Large']);
  });
});

describe('nation names with the states of the frames before (PLAN 2.7e)', () => {
  const none: NameState = { held: () => false, visible: () => false };
  // Nation 7's name on: by its copy's key (PLAN 7.4f45; a map that does not loop has the one copy).
  const on: NameState = { held: (k) => k === nationNameKey(7, 0, 0, 1), visible: (k) => k === nationNameKey(7, 0, 0, 1) };

  it('a name that is on stays below MIN_PX by the hysteresis, and no further', () => {
    const inBand = IN / 1.08;
    expect(lay(ALONE, ['Xy'], inBand, none)).toEqual([]);
    expect(lay(ALONE, ['Xy'], inBand, on)).toMatchObject([{ id: 7, alpha: 1 }]);
    const below = (IN / ZOOM_HYSTERESIS) * 0.999;
    // Too small now, but still on screen: placed to fade out, wanting nothing, at the size it has.
    const [fading] = lay(ALONE, ['Xy'], below, on);
    expect(fading).toMatchObject({ id: 7, alpha: 0 });
    expect(fading!.fontPx).toBeLessThan(MIN_PX / ZOOM_HYSTERESIS);
    expect(fading!.glyphs).toHaveLength(2);
  });

  it('a name that a larger one pushes out is placed to fade, and does not hold its place against it', () => {
    const two = labels([{ id: 7, x: 200, y: 100, length: 20, thickness: 3, area: 10 }, { id: 2, x: 201, y: 100, length: 20, thickness: 3, area: 90 }]);
    const got = lay(two, ['Small', 'Large'], 3, on);
    expect(got.map((l) => [l.text, l.alpha])).toEqual([['Large', 1], ['Small', 0]]);
  });

  it('tells the names in view that have nothing to show: too small, or in the way', () => {
    const hidden: number[] = [];
    const state: NameState = { held: () => false, visible: () => false, hidden: (id) => hidden.push(id) };
    expect(lay(ALONE, ['Xy'], IN * 0.5, state)).toEqual([]);
    // By its copy's key (PLAN 7.4f45): on a map that does not loop, the one copy.
    expect(hidden).toEqual([nationNameKey(7, 0, 0, 1)]);
    const two = labels([{ id: 1, x: 200, y: 100, length: 20, thickness: 3, area: 10 }, { id: 2, x: 201, y: 100, length: 20, thickness: 3, area: 90 }]);
    hidden.length = 0;
    lay(two, ['Small', 'Large'], 3, state);
    expect(hidden).toEqual([nationNameKey(1, 0, 0, 1)]);
    // Out of view: not told. A pan brings such a name in at once.
    hidden.length = 0;
    // (At 0.75 px per cell the 800 px of the view span 1,067 cells: 1,000 cells east is outside.)
    const away = labels([{ id: 9, x: 1200, y: 100, length: 20, thickness: 3, area: 60 }]);
    expect(lay(away, ['Far'], IN * 0.5, state)).toEqual([]);
    expect(hidden).toEqual([]);
  });
});

// PLAN 2.7k (ADR-74, finding 6): a nation's name is one thing. Its state was kept by nation and
// wrap offset; where the camera's x wraps, the copy on screen is another offset's, and a name
// held on by the hysteresis went out in one frame at the date line.
describe('a name on a looping map (PLAN 2.7k)', () => {
  const LOOP = { w: 400, h: 200, kmPerCell: 100, wrapX: true };
  // Just east of the seam: from x = 0 to x = 20.
  const EDGE = labels([{ id: 7, x: 10, y: 100, length: 20, thickness: 3, area: 60 }]);
  const frame = (bank: SwitchBank<number>, now: number, cx: number, scale: number): PlacedNationLabel[] =>
    fadeNationLabels(bank, now, (state) => layoutNationLabels(EDGE, ['Xy'], { cx, cy: 100, scale }, LOOP, VW, VH, measure, state));
  const HELD = IN * (8.2 / MIN_PX); // the name at 8.2 px: under MIN_PX, inside the hysteresis band

  it('keeps its state when the camera crosses the seam', () => {
    const bank = new SwitchBank<number>();
    // The camera west of the seam, the name large enough to come in: on.
    expect(frame(bank, 0, 390, IN * 1.2)).toMatchObject([{ id: 7, alpha: 1 }]);
    // Zoomed out to 8.2 px: held.
    expect(frame(bank, 1000, 390, HELD)).toMatchObject([{ id: 7, alpha: 1 }]);
    // A pan across x = 0: the camera's x wraps, and the copy on screen is the other offset's.
    expect(frame(bank, 2000, 5, HELD)).toMatchObject([{ id: 7, alpha: 1 }]);
    expect(frame(bank, 3000, 395, HELD)).toMatchObject([{ id: 7, alpha: 1 }]);
    expect(bank.animating(3000)).toBe(false);
  });

  it('a name that is off at that size stays off on both sides of the seam', () => {
    const bank = new SwitchBank<number>();
    expect(frame(bank, 0, 390, HELD)).toEqual([]);
    expect(frame(bank, 1000, 5, HELD)).toEqual([]);
    // It comes in by a fade when the zoom brings it, as anywhere.
    expect(frame(bank, 2000, 5, IN * 1.2)).toMatchObject([{ id: 7, alpha: 0 }]);
    expect(frame(bank, 2000 + FADE_MS, 5, IN * 1.2)).toMatchObject([{ id: 7, alpha: 1 }]);
  });

  // PLAN 7.4f45: the two copies shared one switch, on while either was wanted, and a copy alone in
  // a larger name's way was not drawn: it went out in one frame. Each copy has its switch now.
  it("two copies of a name have a switch each: the one in a larger name's way fades out, the other stays, and it rests", () => {
    const bank = new SwitchBank<number>();
    const copy = (key: number, alpha: number): PlacedNationLabel => ({ id: 7, key, text: 'Xy', fontPx: 10, area: 1, glyphs: [], curved: false, alpha });
    const [a, b] = [nationNameKey(7, 10, 0, 400), nationNameKey(7, 410, 0, 400)];
    expect(a).not.toBe(b);
    // Both wanted, new to the view: on at once.
    expect(fadeNationLabels(bank, 0, () => [copy(a, 1), copy(b, 1)]).map((l) => l.alpha)).toEqual([1, 1]);
    // The second copy alone in a larger name's way: it fades out where it stands; the first stays.
    expect(fadeNationLabels(bank, 1000, () => [copy(a, 1), copy(b, 0)]).map((l) => l.alpha)).toEqual([1, 1]);
    const half = fadeNationLabels(bank, 1000 + FADE_MS / 2, () => [copy(a, 1), copy(b, 0)]).map((l) => l.alpha);
    expect(half[0]).toBe(1);
    expect(half[1]).toBeCloseTo(0.5, 12);
    expect(fadeNationLabels(bank, 1000 + FADE_MS, () => [copy(a, 1), copy(b, 0)]).map((l) => l.alpha)).toEqual([1, 0]);
    expect(bank.animating(1000 + FADE_MS + 100)).toBe(false);
    // Neither wanted: the first fades out too.
    const out = fadeNationLabels(bank, 4000 + FADE_MS / 2, () => [copy(a, 0)]).map((l) => l.alpha);
    void out;
    const later = fadeNationLabels(bank, 4000 + FADE_MS, () => [copy(a, 0)]).map((l) => l.alpha);
    expect(later[0]).toBeLessThan(1);
  });
});

describe('nation names drawn at sizes of a ladder (PLAN 7.1l5)', () => {
  it('a size of the ladder is at or above the one asked for and within a step of it (19 %), and a zoom asks few of them (ADR-1255)', () => {
    const sizes = new Set<number>();
    for (let px = 7; px <= 64; px *= 1.004) {
      const q = ladderPx(px);
      // A bitmap as large or larger: scaled down only (to the hundredth of a px the font is written in).
      expect(q).toBeGreaterThanOrEqual(px - 0.005);
      expect(q / px).toBeLessThan(2 ** (1 / 4) + 1e-3);
      sizes.add(q);
    }
    // 7 to 64 px is 3.2 octaves: 14 sizes at 4 an octave (27 at the 8 until ADR-1255), where every frame of a zoom
    // had sizes of its own.
    expect(sizes.size).toBeLessThanOrEqual(14);
  });

  it('each glyph is drawn as large as the label, where it was, the font of the ladder scaled', () => {
    const calls: string[] = [];
    let font = '';
    let lineWidth = 0;
    let scale = 1;
    const ctx = {
      save: () => {},
      restore: () => { scale = 1; },
      translate: (x: number, y: number) => calls.push(`at ${x},${y}`),
      rotate: () => {},
      scale: (k: number) => { scale = k; },
      strokeText: (ch: string) => calls.push(`${ch} ${(parseFloat(/([\d.]+)px/.exec(font)![1]!) * scale).toFixed(3)} line ${(lineWidth * scale).toFixed(3)}`),
      fillText: () => {},
      set font(f: string) { font = f; },
      get font() { return font; },
      set lineWidth(w: number) { lineWidth = w; },
      get lineWidth() { return lineWidth; },
    } as unknown as CanvasRenderingContext2D;
    const label: PlacedNationLabel = { id: 1, key: 1, text: 'Ab', fontPx: 23.7, area: 1, curved: false, alpha: 1, glyphs: [{ ch: 'A', x: 10, y: 20, angle: 0 }, { ch: 'b', x: 25, y: 21, angle: 0.1 }] };
    drawNationLabels(ctx, [label], 'sans-serif');
    expect(ladderPx(23.7)).not.toBeCloseTo(23.7, 2);
    expect(calls).toEqual(['at 10,20', `A 23.700 line ${(23.7 * EDGE).toFixed(3)}`, 'at 25,21', `b 23.700 line ${(23.7 * EDGE).toFixed(3)}`]);
  });
});

describe('nation names in the hand of AoC (PLAN 7.4a, ADR-440)', () => {
  it('the glyphs are the name in capitals, spaced; the label keeps the name', () => {
    const [l] = lay(ALONE, ['Xy'], 3);
    expect(l!.text).toBe('Xy');
    expect(l!.glyphs.map((g) => g.ch)).toEqual(['X', 'Y']);
    // Two glyphs a letter's advance and the tracking apart.
    const gap = l!.glyphs[1]!.x - l!.glyphs[0]!.x;
    expect(gap).toBeCloseTo(l!.fontPx * (0.6 + TRACKING), 6);
  });

  it('the spaced capitals fit the curve: a long name is sized to lie within its ends', () => {
    // 20 cells × 6 px = 120 px of curve: ten capitals and nine gaps are sized to lie within it.
    const [l] = lay(ALONE, ['Abcdefghij'], 6);
    const first = l!.glyphs[0]!;
    const last = l!.glyphs.at(-1)!;
    const half = (l!.fontPx * 0.6) / 2;
    expect(last.x + half - (first.x - half)).toBeLessThanOrEqual(120 + 1e-6);
  });

  it('the casing is the one the caller gives: the capitals of a locale', () => {
    const [l] = layoutNationLabels(ALONE, ['ix'], cam(3), GEO, VW, VH, measure, undefined, (s) => s.toLocaleUpperCase('tr'));
    expect(l!.glyphs.map((g) => g.ch)).toEqual(['İ', 'X']);
  });

  it('a name is white with an edge of a deep shade of its land; over a light land the other way round (R92a)', () => {
    const rgb = (css: string): number[] => /rgba\((\d+), (\d+), (\d+)/.exec(css)!.slice(1, 4).map(Number);
    const pink = 0xc84b64; // Poland
    const ink = nameInk(pink);
    expect(rgb(ink.fill)).toEqual([255, 255, 255]);
    expect(rgb(ink.edge)).toEqual([0xc8, 0x4b, 0x64].map((v) => Math.round(v * NAME_SHADE)));
    // Of the land's hue: red stays the largest channel of the edge.
    expect(rgb(ink.edge)[0]).toBe(Math.max(...rgb(ink.edge)));
    // Germany's dark grey: white too.
    expect(rgb(nameInk(0x5a5a5a).fill)).toEqual([255, 255, 255]);
    // Japan's off-white, over LIGHT_NATION: dark letters, a white edge.
    const japan = 0xf0ead6;
    expect(luminance(japan)).toBeGreaterThan(LIGHT_NATION);
    const light = nameInk(japan);
    expect(rgb(light.fill)).toEqual([0xf0, 0xea, 0xd6].map((v) => Math.round(v * NAME_SHADE)));
    expect(rgb(light.edge)).toEqual([255, 255, 255]);
  });

  it('every name of 1938 is told from its land by a contrast of 2 at least: more than before R92a (1.99 the least)', () => {
    const contrast = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    let least = Infinity;
    let which = '';
    let white = 0;
    for (const n of NATIONS_1938) {
      const land = parseInt(n.color.slice(1), 16);
      const m = /rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/.exec(nameInk(land).fill)!;
      const a = Number(m[4]);
      // The letters over the land, as they are drawn: by their opacity.
      const over = [1, 2, 3].map((i, k) => Math.round(Number(m[i]) * a + ((land >> (16 - 8 * k)) & 255) * (1 - a)));
      const c = contrast(luminance(land), luminance((over[0]! << 16) | (over[1]! << 8) | over[2]!));
      if (c < least) [least, which] = [c, n.tag];
      if (m[1] === '255' && m[2] === '255' && m[3] === '255') white++;
    }
    process.stderr.write(`names of 1938: the least contrast ${least.toFixed(2)} (${which}); ${white} of ${NATIONS_1938.length} white\n`);
    expect(least).toBeGreaterThanOrEqual(2);
    // White is the rule: four names in five at least.
    expect(white / NATIONS_1938.length).toBeGreaterThan(0.8);
  });

  it('each name is drawn in the ink of its own nation, and without a colour in the plain one', () => {
    const fills: string[] = [];
    const ctx = {
      save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {}, scale: () => {},
      strokeText: () => {}, fillText: function (this: { fillStyle: string }) { fills.push(this.fillStyle); },
      font: '', lineWidth: 0, fillStyle: '', strokeStyle: '', globalAlpha: 1, textAlign: '', textBaseline: '',
    } as unknown as CanvasRenderingContext2D;
    const one = (id: number): PlacedNationLabel => ({ id, key: id, text: 'A', fontPx: 20, area: 1, curved: false, alpha: 1, glyphs: [{ ch: 'A', x: 0, y: 0, angle: 0 }] });
    drawNationLabels(ctx, [one(1), one(2)], 'sans-serif', (id) => (id === 1 ? 0xc84b64 : undefined));
    expect(fills).toEqual([nameInk(0xc84b64).fill, 'rgba(20, 22, 30, 0.82)']);
  });
});

// PLAN 7.4f29: the glyphs drawn once into one atlas and then as pieces of it. Stroked and filled
// as text at their angles, each frame of a zoom from the world to T1 outlined them anew: 11 to 17
// frames of some 230 missed 60 Hz; with the atlas none (as with the names laid out and not drawn).
describe('the names drawn from a glyph atlas (PLAN 7.4f29)', () => {
  /** An atlas canvas that counts what is drawn into it. */
  const atlasCanvas = (log?: string[], name = 'atlas') => {
    const drawn: string[] = [];
    /** The box each glyph was clipped to, and each rectangle cleared (ROADMAP R92a). */
    const clips: number[][] = [];
    const cleared: number[][] = [];
    const ctx = {
      setTransform: () => {}, clearRect: (...r: number[]) => { cleared.push(r); log?.push(`${r[2] === ATLAS_PX ? 'wipe' : 'clear'} ${name}`); },
      strokeText: (ch: string) => { drawn.push(ch); log?.push(`glyph ${name}`); }, fillText: () => {},
      save: () => {}, restore: () => {}, beginPath: () => {}, rect: (...r: number[]) => clips.push(r), clip: () => {},
      font: '', textAlign: '', textBaseline: '', lineJoin: '', lineWidth: 0, strokeStyle: '', fillStyle: '',
    } as unknown as CanvasRenderingContext2D;
    return { canvas: { atlas: name } as unknown as CanvasImageSource, ctx, drawn, clips, cleared };
  };
  /** Glyphs measured as a browser does: a capital of 0.7 em by 0.72, about its point. */
  const measured = <T extends { ctx: CanvasRenderingContext2D }>(a: T): T => {
    (a.ctx as unknown as { measureText: (ch: string) => TextMetrics }).measureText = () => {
      const px = parseFloat(/([\d.]+)px/.exec((a.ctx as unknown as { font: string }).font)![1]!);
      return { actualBoundingBoxLeft: 0.35 * px, actualBoundingBoxRight: 0.35 * px, actualBoundingBoxAscent: 0.36 * px, actualBoundingBoxDescent: 0.36 * px } as TextMetrics;
    };
    return a;
  };
  /** An atlas of pages, each its own canvas, made as asked for (ADR-1260); `log` lists what is drawn in order. */
  const pagedAtlas = (log?: string[], measure = false) => {
    const pages: ReturnType<typeof atlasCanvas>[] = [];
    const make = () => {
      const p = atlasCanvas(log, `page ${pages.length}`);
      pages.push(measure ? measured(p) : p);
      return p;
    };
    /** Each glyph's box, down the whole atlas. */
    const boxes = () => pages.flatMap((p, i) => p.cleared.filter((r) => r[2] !== ATLAS_PX).map((r) => [r[0]!, i * PAGE_PX + r[1]!, r[2]!, r[3]!]));
    return { pages, make, boxes };
  };
  /** The page's canvas at `dpr`: each piece drawn, its source and the size it is drawn at. */
  const target = (dpr: number) => {
    const out: { src: unknown; sx: number; sy: number; sw: number; sh: number; scale: number; at: string }[] = [];
    let scale = 1;
    let at = '';
    const ctx = {
      getTransform: () => ({ a: dpr, b: 0 }), save: () => {}, restore: () => { scale = 1; },
      translate: (x: number, y: number) => { at = `${x},${y}`; }, rotate: () => {}, scale: (k: number) => { scale = k; },
      drawImage: (src: unknown, sx: number, sy: number, sw: number, sh: number) => out.push({ src, sx, sy, sw, sh, scale, at }),
      strokeText: () => { throw new Error('drawn as text'); }, fillText: () => {}, globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;
    return { ctx, out };
  };
  const label = (id: number, text: string, px: number): PlacedNationLabel => ({ id, key: id, text, fontPx: px, area: 1, curved: false, alpha: 1, glyphs: [...text].map((ch, i) => ({ ch, x: 10 * i, y: 5, angle: 0.1 * i })) });

  it('a pinch in from the world (ADR-1250): a name grown twenty times makes no glyph, and its letters off the canvas are not drawn', () => {
    const a = atlasCanvas();
    const sprites = new GlyphSprites(() => a);
    const t = target(2);
    (t.ctx as unknown as { canvas: { width: number; height: number } }).canvas = { width: 800, height: 1200 }; // 400 × 600 CSS px
    const held = new Map<number, number>();
    const name = (px: number, k: number): PlacedNationLabel => ({ ...label(1, 'ABCD', px), glyphs: [...'ABCD'].map((ch, i) => ({ ch, x: 100 + 80 * i * k, y: 300, angle: 0 })) });
    drawNationLabels(t.ctx, [name(12, 1)], 'sans-serif', () => 0xc84b64, sprites, held);
    expect(sprites.made).toBe(4);
    for (let k = 1; k <= 20; k *= 1.1) drawNationLabels(t.ctx, [name(12 * k, k)], 'sans-serif', () => 0xc84b64, sprites, held);
    expect([sprites.made, sprites.restarts, held.get(1)]).toEqual([4, 0, ladderPx(12)]);
    // At twenty times only its first letter is on the canvas.
    t.out.length = 0;
    drawNationLabels(t.ctx, [name(240, 20)], 'sans-serif', () => 0xc84b64, sprites, held);
    expect(t.out).toHaveLength(1);
  });

  it('a glyph of a size and ink is drawn into the atlas once, and each frame as its piece', () => {
    const a = atlasCanvas();
    const sprites = new GlyphSprites(() => a);
    const t = target(2);
    drawNationLabels(t.ctx, [label(1, 'ABA', 23.7)], 'sans-serif', () => 0xc84b64, sprites);
    drawNationLabels(t.ctx, [label(1, 'ABA', 23.7)], 'sans-serif', () => 0xc84b64, sprites);
    // A and B once each, in the atlas; six pieces drawn, A's twice from one place.
    expect(a.drawn).toEqual(['A', 'B']);
    expect(sprites.made).toBe(2);
    expect(t.out).toHaveLength(6);
    expect(t.out[0]!.sx).toBe(t.out[2]!.sx);
    expect(t.out[1]!.sx).toBeGreaterThan(t.out[0]!.sx);
    // Drawn where the glyph is, at the label's size: the ladder's size × k, in device px ÷ the DPR.
    const k = 23.7 / ladderPx(23.7);
    expect(t.out[1]!.at).toBe('10,5');
    for (const p of t.out) expect(p.scale).toBeCloseTo(k / 2, 12);
    // Another ink, another glyph.
    drawNationLabels(t.ctx, [label(2, 'A', 23.7)], 'sans-serif', () => undefined, sprites);
    expect(a.drawn).toEqual(['A', 'B', 'A']);
  });

  // ADR-1244: a pinch made every letter of every name anew at each of the ladder's steps it passed.
  it('a pinch holds each name at the size it had, within an octave, so a pinch of 23.7 to 40 px makes no glyph', () => {
    const a = atlasCanvas();
    const sprites = new GlyphSprites(() => a);
    const t = target(2);
    const held = new Map<number, number>();
    drawNationLabels(t.ctx, [label(1, 'AB', 23.7)], 'sans-serif', () => 0xc84b64, sprites, held);
    expect(held.get(1)).toBe(ladderPx(23.7));
    let lastPx = 23.7;
    for (let px = 23.7; px <= 40; px *= 1.02) {
      drawNationLabels(t.ctx, [label(1, 'AB', px)], 'sans-serif', () => 0xc84b64, sprites, held);
      lastPx = px;
    }
    expect(sprites.made).toBe(2);
    // Where it was, as large as the label: the held bitmap scaled, by more than 1.4.
    const last = t.out.at(-1)!;
    expect(last.scale).toBeCloseTo(lastPx / ladderPx(23.7) / 2, 12);
    expect(last.scale).toBeGreaterThan(1.4 / 2);
    // Larger, never made anew (ADR-1250): a pinch in from the world grew the names past MAX_PX. Smaller, past the
    // octave a size of the ladder again, and held from there.
    expect(heldLadderPx(60, ladderPx(23.7))).toBe(ladderPx(23.7));
    expect(heldLadderPx(1000, ladderPx(23.7))).toBe(ladderPx(23.7));
    expect(heldLadderPx(12, ladderPx(23.7))).toBe(ladderPx(23.7));
    expect(heldLadderPx(11, ladderPx(23.7))).toBe(ladderPx(11));
    expect(heldLadderPx(30, undefined)).toBe(ladderPx(30));
    // Without a pinch, the ladder as before: the sizes passed make their glyphs.
    drawNationLabels(t.ctx, [label(1, 'AB', 40)], 'sans-serif', () => 0xc84b64, sprites);
    expect(sprites.made).toBe(4);
  });

  // ADR-1255: at far zoom a change of zoom asked for some 40 glyphs of up to 64 px; each was given a capital's box of
  // 1.3 em by 1.5, so the atlas held some 90 and started again every two or three steps of a zoom.
  it('a measured glyph gets its own box, its edge and a px round it, and is drawn with its point where the label puts it', () => {
    const a = atlasCanvas();
    const set: number[][] = [];
    // A capital of 0.7 em by 0.72, its point (centre, middle) 0.35 em from either side, 0.36 from top and bottom.
    (a.ctx as unknown as { measureText: (ch: string) => TextMetrics }).measureText = () => {
      const px = parseFloat(/([\d.]+)px/.exec((a.ctx as unknown as { font: string }).font)![1]!);
      return { actualBoundingBoxLeft: 0.35 * px, actualBoundingBoxRight: 0.35 * px, actualBoundingBoxAscent: 0.36 * px, actualBoundingBoxDescent: 0.36 * px } as TextMetrics;
    };
    (a.ctx as unknown as { setTransform: (...m: number[]) => void }).setTransform = (...m: number[]) => void set.push(m);
    const sprites = new GlyphSprites(() => a);
    const t = target(2);
    const placed: { dx: number; dy: number }[] = [];
    (t.ctx as unknown as { drawImage: (...v: number[]) => void }).drawImage = (_s: number, _sx: number, _sy: number, _sw: number, _sh: number, dx: number, dy: number) => void placed.push({ dx, dy });
    drawNationLabels(t.ctx, [label(1, 'A', 64)], 'sans-serif', () => 0xc84b64, sprites);
    const line = 64 * EDGE;
    const left = Math.ceil((0.35 * 64 + line) * 2) + 2;
    const up = Math.ceil((0.36 * 64 + line) * 2) + 2;
    const box = a.cleared.at(-1)!;
    expect(box[2]).toBe(2 * left);
    expect(box[3]).toBe(2 * up);
    // A third of the box a capital's was given (1.3 em by 1.5 and the edge), and drawn about its own point.
    expect((box[2]! * box[3]!) / ((Math.ceil((64 * 1.3 + line * 2) * 2) + 2) * (Math.ceil((64 * 1.5 + line * 2) * 2) + 2))).toBeLessThan(0.4);
    expect(set.at(-1)).toEqual([2, 0, 0, 2, box[0]! + left, box[1]! + up]);
    expect(placed).toEqual([{ dx: -left, dy: -up }]);
    // So 26 letters in four inks at 64 px, the most a view asks for at far zoom, fit the atlas with room.
    const many = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let f = 0; f < 20; f++) drawNationLabels(t.ctx, [0x336699, 0x993366, 0x669933, 0xc84b64].map((c) => label(c, many, 64)), 'sans-serif', (id) => id, sprites);
    expect([sprites.made, sprites.restarts]).toEqual([104, 0]);
  });

  it('a frame makes GLYPHS_A_FRAME glyphs at most; past them a glyph of another size stands in, scaled to the label (ADR-1255)', () => {
    const a = atlasCanvas();
    const sprites = new GlyphSprites(() => a);
    const t = target(2);
    const name = 'ABCDEFGHIJKL';
    drawNationLabels(t.ctx, [label(1, name, 20)], 'sans-serif', () => 0xc84b64, sprites);
    // A first sight of the name: no glyph to stand in, all made.
    expect(sprites.made).toBe(12);
    // A step of the zoom: GLYPHS_A_FRAME made, the rest drawn from the size before, as large as the label.
    t.out.length = 0;
    drawNationLabels(t.ctx, [label(1, name, 40)], 'sans-serif', () => 0xc84b64, sprites);
    expect(sprites.made).toBe(12 + GLYPHS_A_FRAME);
    expect(t.out).toHaveLength(12);
    const scales = t.out.map((p) => p.scale);
    for (const k of scales.slice(0, GLYPHS_A_FRAME)) expect(k).toBeCloseTo(40 / ladderPx(40) / 2, 12);
    for (const k of scales.slice(GLYPHS_A_FRAME)) expect(k).toBeCloseTo(40 / ladderPx(20) / 2, 12);
    // The frame after makes the rest.
    drawNationLabels(t.ctx, [label(1, name, 40)], 'sans-serif', () => 0xc84b64, sprites);
    expect(sprites.made).toBe(24);
    t.out.length = 0;
    drawNationLabels(t.ctx, [label(1, name, 40)], 'sans-serif', () => 0xc84b64, sprites);
    expect(sprites.made).toBe(24);
    for (const p of t.out) expect(p.scale).toBeCloseTo(40 / ladderPx(40) / 2, 12);
  });

  // ADR-1257: on the user's iPhone after ADR-1255 every slow frame left followed 7 to 22 glyphs made in it.
  it('a frame the view does not draw makes the last names\' glyphs a step and two up and down the ladder, one a call (ADR-1257)', () => {
    const a = atlasCanvas();
    const sprites = new GlyphSprites(() => a);
    const t = target(2);
    const names = [label(1, 'ROMA', 20), label(2, 'ROMA', 30)];
    expect(sprites.ahead()).toBe(0);
    drawNationLabels(t.ctx, names, 'sans-serif', (id) => (id === 1 ? 0xc84b64 : 0x336699), sprites);
    expect(sprites.made).toBe(8);
    expect(ladderStepPx(20, 1)).toBeCloseTo(ladderPx(20) * 2 ** 0.25, 1);
    expect(ladderStepPx(20, -1)).toBeLessThan(20);
    // 4 letters of 2 names at 4 sizes each, one a call.
    let n = 0;
    while (sprites.ahead() === 1) n++;
    expect(n).toBe(32);
    expect(sprites.ahead(5)).toBe(0);
    // A zoom a step in, then a step out from where it began: nothing to make, every glyph its own size.
    t.out.length = 0;
    const made = sprites.made;
    drawNationLabels(t.ctx, [label(1, 'ROMA', ladderStepPx(20, 1)), label(2, 'ROMA', ladderStepPx(30, 1))], 'sans-serif', (id) => (id === 1 ? 0xc84b64 : 0x336699), sprites);
    drawNationLabels(t.ctx, [label(1, 'ROMA', ladderStepPx(20, -2)), label(2, 'ROMA', ladderStepPx(30, -2))], 'sans-serif', (id) => (id === 1 ? 0xc84b64 : 0x336699), sprites);
    expect(sprites.made).toBe(made);
    expect(sprites.madeAhead).toBe(32);
    // The same names laid out anew at the same sizes ask for nothing more.
    drawNationLabels(t.ctx, names.map((l) => ({ ...l })), 'sans-serif', (id) => (id === 1 ? 0xc84b64 : 0x336699), sprites);
    expect(sprites.ahead(100)).toBe(0);
  });

  it('glyphs are made ahead only while the atlas is filled less than AHEAD_FILL, and never start it again (ADR-1257)', () => {
    // Measured glyphs, as a browser's (ADR-1260): a page of 256 px holds two or three shelves of them.
    const a = pagedAtlas(undefined, true);
    const sprites = new GlyphSprites(a.make);
    const t = target(2);
    // 120 letters of 40 px, a third of the atlas or so; ahead, their sizes up to 2 steps larger would fill it.
    const many = Array.from({ length: 120 }, (_, i) => String.fromCharCode(0x4e00 + i)).join('');
    drawNationLabels(t.ctx, [label(1, many, 40)], 'sans-serif', () => 0x336699, sprites);
    expect(sprites.restarts).toBe(0);
    expect(Math.max(...a.boxes().map((r) => r[1]! + r[3]!))).toBeLessThan(ATLAS_PX / 2);
    while (sprites.ahead(10) > 0);
    expect(sprites.restarts).toBe(0);
    expect(sprites.madeAhead).toBeGreaterThan(0);
    expect(sprites.madeAhead).toBeLessThan(4 * 120);
    const used = Math.max(...a.boxes().map((r) => r[1]! + r[3]!));
    expect(used).toBeLessThanOrEqual(ATLAS_PX);
    // The shelf that crossed AHEAD_FILL is the last one begun.
    expect(Math.min(...a.boxes().map((r) => r[1]!).filter((y) => y > ATLAS_PX * AHEAD_FILL))).toBe(Infinity);
  });

  // ADR-1258: the user's iPhone drew each new glyph some 7 to 9 ms after the frame's code, which took 2 ms at most.
  it('a phone\'s frame makes PHONE_GLYPHS_A_FRAME glyphs, and the main thread\'s ms on them are kept (ADR-1258)', () => {
    const a = atlasCanvas();
    let now = 0;
    const sprites = new GlyphSprites(() => a, () => (now += 0.5));
    sprites.perFrame = PHONE_GLYPHS_A_FRAME;
    expect(PHONE_GLYPHS_A_FRAME).toBeLessThan(GLYPHS_A_FRAME);
    const t = target(2);
    const name = 'ABCDEFGHIJKL';
    drawNationLabels(t.ctx, [label(1, name, 20)], 'sans-serif', () => 0xc84b64, sprites);
    expect(sprites.made).toBe(12);
    // Each glyph made is timed: two reads of a clock that moves 0.5 ms a read.
    expect(sprites.ms).toBeCloseTo(12 * 0.5, 9);
    drawNationLabels(t.ctx, [label(1, name, 40)], 'sans-serif', () => 0xc84b64, sprites);
    expect(sprites.made).toBe(12 + PHONE_GLYPHS_A_FRAME);
    // Four frames more make the rest, three a frame.
    for (let f = 0; f < 4; f++) drawNationLabels(t.ctx, [label(1, name, 40)], 'sans-serif', () => 0xc84b64, sprites);
    expect(sprites.made).toBe(24);
    expect(sprites.ms).toBeCloseTo(24 * 0.5, 9);
  });

  // ADR-1260: the user's iPhone after ADR-1258: slow frames of 72 to 79 ms after 4 to 8 glyphs, the code drawing them
  // 1 ms at most. One atlas of 2048 px a side, a glyph added between the pieces drawn from it: sent to the GPU, 16 MB, once a glyph.
  it('the atlas is pages, each its own canvas, and no glyph crosses from one to the next (ADR-1260)', () => {
    const a = pagedAtlas(undefined, true);
    const sprites = new GlyphSprites(a.make);
    const t = target(2);
    const many = Array.from({ length: 150 }, (_, i) => String.fromCharCode(0x4e00 + i)).join('');
    drawNationLabels(t.ctx, [label(1, many, 48)], 'sans-serif', () => 0x336699, sprites);
    expect(sprites.restarts).toBe(0);
    // Made as the shelves reach them: more than one, not yet all.
    expect(sprites.pageCount).toBe(a.pages.length);
    expect(sprites.pageCount).toBeGreaterThan(1);
    expect(sprites.pageCount).toBeLessThan(ATLAS_PAGES);
    for (const p of a.pages) {
      const boxes = p.cleared.filter((r) => r[2] !== ATLAS_PX);
      expect(boxes.length).toBeGreaterThan(0);
      for (const r of boxes) expect(r[1]! + r[3]!).toBeLessThanOrEqual(PAGE_PX);
      // Drawn from its own page: as many pieces from it as glyphs on it.
      expect(t.out.filter((o) => o.src === p.canvas)).toHaveLength(boxes.length);
      // The glyph's clip on its own page.
      expect(p.clips).toHaveLength(boxes.length);
    }
  });

  it('a frame gets every glyph before it draws a piece, so a page goes to the GPU once a frame (ADR-1260)', () => {
    const log: string[] = [];
    const a = pagedAtlas(log, true);
    const sprites = new GlyphSprites(a.make);
    const t = target(2);
    (t.ctx as unknown as { drawImage: (src: { atlas: string }) => void }).drawImage = (src) => void log.push(`piece ${src.atlas}`);
    drawNationLabels(t.ctx, [label(1, 'ABCDEF', 30), label(2, 'GHIJ', 20)], 'sans-serif', () => 0x336699, sprites);
    const first = log.findIndex((e) => e.startsWith('piece'));
    expect(log.filter((e) => e.startsWith('glyph'))).toHaveLength(10);
    expect(log.slice(first).every((e) => e.startsWith('piece'))).toBe(true);
    // A frame after: a zoom's new size, a glyph or two made, and drawn after all of them.
    log.length = 0;
    drawNationLabels(t.ctx, [label(1, 'ABCDEF', 40), label(2, 'GHIJ', 20)], 'sans-serif', () => 0x336699, sprites);
    const at = log.findIndex((e) => e.startsWith('piece'));
    expect(log.slice(0, at).filter((e) => e.startsWith('glyph')).length).toBeGreaterThan(0);
    expect(log.slice(at).every((e) => e.startsWith('piece'))).toBe(true);
    expect(log.filter((e) => e.startsWith('piece'))).toHaveLength(10);
  });

  it('an atlas that starts again in a frame first draws the pieces got from it (ADR-1260)', () => {
    const log: string[] = [];
    const a = pagedAtlas(log);
    const sprites = new GlyphSprites(a.make);
    const t = target(2);
    (t.ctx as unknown as { drawImage: (src: { atlas: string }) => void }).drawImage = (src) => void log.push(`piece ${src.atlas}`);
    const many = Array.from({ length: 300 }, (_, i) => String.fromCharCode(0x4e00 + i)).join('');
    drawNationLabels(t.ctx, [label(1, many, 64)], 'sans-serif', () => 0x336699, sprites);
    expect(sprites.restarts).toBeGreaterThanOrEqual(2);
    expect(log.filter((e) => e.startsWith('piece'))).toHaveLength(300);
    // Between two wipes, a piece for each glyph made, drawn before the wipe that would take its page.
    let glyphs = 0;
    let pieces = 0;
    for (const e of log) {
      if (e.startsWith('glyph')) glyphs++;
      else if (e.startsWith('piece')) pieces++;
      else if (e.startsWith('wipe page 0')) {
        expect(pieces).toBe(glyphs);
      }
    }
    expect(pieces).toBe(glyphs);
  });

  it('a full atlas starts again; where no canvas can be made the names are drawn as text', () => {
    const a = atlasCanvas();
    const sprites = new GlyphSprites(() => a);
    // Glyphs of 64 px at a DPR of 2 are some 190 px a side: a 2048 px atlas holds about 100.
    const many = Array.from({ length: 300 }, (_, i) => String.fromCharCode(0x4e00 + i)).join('');
    const t = target(2);
    drawNationLabels(t.ctx, [label(1, many, 64)], 'sans-serif', () => 0x336699, sprites);
    expect(sprites.restarts).toBeGreaterThanOrEqual(2);
    expect(sprites.size).toBeLessThan(300);
    // Each restart wipes the whole atlas, every page (ROADMAP R92a, ADR-1260): what stood beside a new glyph's box was
    // read across its side.
    expect(sprites.pageCount).toBe(ATLAS_PAGES);
    expect(a.cleared.filter((r) => r[0] === 0 && r[1] === 0 && r[2] === ATLAS_PX && r[3] === PAGE_PX)).toHaveLength(sprites.restarts * ATLAS_PAGES);
    // And each glyph is drawn inside its box, a px clear of its sides.
    expect(a.clips).toHaveLength(300);
    for (const [k, c] of a.clips.entries()) {
      const box = a.cleared.filter((r) => r[2] !== ATLAS_PX)[k]!;
      expect(c).toEqual([box[0]! + 1, box[1]! + 1, box[2]! - 2, box[3]! - 2]);
    }
    // Every glyph drawn, each from inside its page.
    expect(t.out).toHaveLength(300);
    for (const p of t.out) {
      expect(p.sx + p.sw).toBeLessThanOrEqual(ATLAS_PX);
      expect(p.sy + p.sh).toBeLessThanOrEqual(PAGE_PX);
    }
    // No canvas: the text path, as before.
    const strokes: string[] = [];
    const ctx = {
      getTransform: () => ({ a: 1, b: 0 }), save: () => {}, restore: () => {}, translate: () => {}, rotate: () => {}, scale: () => {},
      strokeText: (ch: string) => strokes.push(ch), fillText: () => {}, font: '', lineWidth: 0, globalAlpha: 1,
    } as unknown as CanvasRenderingContext2D;
    drawNationLabels(ctx, [label(1, 'AB', 20)], 'sans-serif', () => undefined, new GlyphSprites(() => null));
    expect(strokes).toEqual(['A', 'B']);
  });
});

// PLAN 7.4f45: a name whose curve crosses the seam, the view's left edge just past the seam: the
// copy beyond it reaches into the view. The layout took only the copies whose map meets the view.
describe('a nation name across the seam (PLAN 7.4f45)', () => {
  it('is laid out where its copy beyond the seam reaches into the view', () => {
    const LOOP = { w: 400, h: 200, kmPerCell: 100, wrapX: true };
    // From x 389 to 409, its middle (where its letters are) a cell west of the seam at 400.
    const ACROSS = labels([{ id: 7, x: 399, y: 100, length: 20, thickness: 3, area: 60 }]);
    const scale = IN * 1.5;
    // The view's left edge at x 400.2 (folded: 0.2): its letters reach over the seam into it.
    const camera = { cx: 0.2 + VW / 2 / scale, cy: 100, scale };
    const got = layoutNationLabels(ACROSS, ['Xy'], camera, LOOP, VW, VH, measure);
    const seen = got.filter((l) => l.alpha > 0 && l.glyphs.some((g) => g.x >= 0 && g.x <= VW));
    expect(seen.length, 'a copy with letters in the view').toBeGreaterThan(0);
  });
});
