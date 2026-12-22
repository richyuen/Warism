import { describe, expect, it } from 'vitest';
import { boardInset } from '../../src/app/diorama/board';

// ROADMAP R459 (ADR-1386): the field is a board in a frame between the cards and the rails.
describe('the diorama\'s board', () => {
  it('begins under the card that ends first and ends above the highest rail', () => {
    const at = boardInset([82, 64, 118], [742, 700], 800, false);
    expect(at.top - at.wood).toBe(58);
    expect(800 - (at.bottom - at.wood)).toBe(692);
    expect(at.side).toBe(20);
  });
  it('is thinner on a phone, and leaves it more of the field', () => {
    const [desk, phone] = [boardInset([64], [742], 800, false), boardInset([64], [742], 800, true)];
    expect(phone.wood).toBeLessThan(desk.wood);
    expect(phone.side).toBeLessThanOrEqual(8);
    expect(phone.bottom).toBeLessThan(desk.bottom);
  });
  it('without bars it is the window but for the felt and the wood', () => {
    const at = boardInset([], [], 800, false);
    expect([at.top, at.side, at.bottom]).toEqual([20, 20, 20]);
  });
});
