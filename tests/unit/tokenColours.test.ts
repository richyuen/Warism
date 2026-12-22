import { describe, expect, it } from 'vitest';
import { CARD_BAR, CARD_RETREAT, TOKEN } from '../../src/render/units/tokenColours';

// ROADMAP R464 (ADR-1390): what is written on a card reads on it, an army's and a navy's.
const lum = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const u = parseInt(hex.slice(i, i + 2), 16) / 255;
    return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string): number => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

describe('the cards on the map', () => {
  it('figures at 7 to 1, a bar in each of its colours and a retreat at 3 to 1 or more', () => {
    expect(contrast(TOKEN.ink, TOKEN.army)).toBeGreaterThanOrEqual(7);
    expect(contrast(TOKEN.navyInk, TOKEN.navy)).toBeGreaterThanOrEqual(7);
    for (const card of [TOKEN.army, TOKEN.navy]) {
      for (const c of [CARD_BAR.well, CARD_BAR.half, CARD_BAR.low]) expect(contrast(c, card), `${c} on ${card}`).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(CARD_RETREAT, TOKEN.army)).toBeGreaterThanOrEqual(4.5);
  });
});
