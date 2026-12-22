import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Camera, MapGeometry } from '../../src/render/camera';
import { CITY_WEIGHT, loadMapFonts, TAG_WEIGHT, UNIT_FONT } from '../../src/render/labels/fonts';
import { COUNTER_BALL_R, CounterLayer, type CounterSource } from '../../src/render/units/counters';
import { POINTER_FONT } from '../../src/render/units/enemyPointers';
import { TAG_NAME_FONT, TAG_STRENGTH_FONT } from '../../src/render/units/tags';

// ROADMAP R472: the map's small lettering. In the ball look a counter's number began at its ball's rim, while the 3 px kept for
// the flag look's band stood empty at the card's other end; the tags and the pointers were lettered in the system's face.

interface Written {
  text: string;
  x: number;
}

/** A 2D context that keeps what is written on it, 6 px a letter. */
function recorder(): { ctx: CanvasRenderingContext2D; written: Written[] } {
  const written: Written[] = [];
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, k) {
      if (k === 'measureText') return (t: string) => ({ width: t.length * 6 });
      if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop: () => {} });
      if (k === 'fillText') return (text: string, x: number) => written.push({ text, x });
      if (k in target) return target[k];
      return () => {};
    },
    set(target, k, v) {
      target[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, written };
}

const GEO: MapGeometry = { w: 4000, h: 2000, kmPerCell: 5, wrapX: false };
const CAM: Camera = { cx: 2000, cy: 1000, scale: 1 };

/** The one counter of `src`, its box and where its words are, in the ball look or the flag look. */
function drawn(src: CounterSource[], balls: boolean): { x: number; w: number; written: Written[] } {
  const L = new CounterLayer();
  const { ctx, written } = recorder();
  L.draw(ctx, src, CAM, GEO, 800, 600, 1, 0, () => '#888888', () => null, 1, balls);
  expect(L.drawn).toHaveLength(1);
  return { x: L.drawn[0]!.x, w: L.drawn[0]!.w, written };
}

afterEach(() => vi.unstubAllGlobals());

describe('the map’s small lettering (ROADMAP R472)', () => {
  const one: CounterSource[] = [{ x: 2000, y: 1000, nation: 1, strength: 12_000 }];
  const folded: CounterSource[] = [...one, { x: 2003, y: 1000, nation: 2, strength: 9_000 }];

  it('a counter’s number stands clear of its ball and of the card’s end, the card as wide in either look', () => {
    for (const src of [one, folded]) {
      const ball = drawn(src, true);
      const flag = drawn(src, false);
      expect(ball.w).toBe(flag.w);
      const rim = ball.x + 7 + COUNTER_BALL_R;
      expect(ball.written[0]!.x - rim, 'between the ball and the number').toBeGreaterThanOrEqual(2);
      const last = ball.written.at(-1)!;
      expect(ball.x + ball.w - (last.x + last.text.length * 6), 'between the last figure and the card’s end').toBeGreaterThanOrEqual(2);
      // Where the flag look has it: the same card, a ball for the flag.
      expect(ball.written.map((t) => t.x - ball.x)).toEqual(flag.written.map((t) => t.x - flag.x));
    }
  });

  it('the tags and the pointers are in the counters’ face, in weights that are loaded with it', () => {
    for (const font of [TAG_STRENGTH_FONT(1), TAG_NAME_FONT(1), POINTER_FONT(1)]) expect(font.endsWith(UNIT_FONT), font).toBe(true);
    expect(TAG_NAME_FONT(1).startsWith(`${TAG_WEIGHT} `)).toBe(true);
    expect(TAG_STRENGTH_FONT(1).startsWith('700 ')).toBe(true);
    expect(POINTER_FONT(1).startsWith('700 ')).toBe(true);
  });

  it('the map asks for both weights before it says its faces are in, and draws again then', async () => {
    const asked: string[] = [];
    vi.stubGlobal('document', { fonts: { load: (f: string) => (asked.push(f), Promise.resolve([])) } });
    await loadMapFonts();
    for (const w of [CITY_WEIGHT, TAG_WEIGHT]) expect(asked.some((f) => f.startsWith(`${w} `) && f.endsWith(' Barlow')), `Barlow ${w} of ${asked}`).toBe(true);
  });
});
