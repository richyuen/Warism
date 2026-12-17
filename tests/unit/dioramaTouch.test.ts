import { describe, expect, it } from 'vitest';
import { TURN_FROM, TwoFingers } from '../../src/app/diorama/touch';

// ROADMAP R398: two fingers on the diorama's field.
const at = (deg: number, r = 100): { x: number; y: number } => ({ x: r * Math.cos((deg * Math.PI) / 180), y: r * Math.sin((deg * Math.PI) / 180) });
const O = { x: 0, y: 0 };

/** One finger round the other from `from` to `to` degrees, a degree a move: the turn in all, in degrees. */
function round(from: number, to: number): number {
  const two = new TwoFingers();
  let sum = 0;
  const step = Math.sign(to - from);
  for (let d = from; d !== to; d += step) sum += two.move(O, at(d), at(d + step)).turn;
  return (sum * 180) / Math.PI;
}

describe('two fingers', () => {
  it('apart brings the camera nearer, together takes it away, with no turn', () => {
    const two = new TwoFingers();
    expect(two.move(O, at(0, 100), at(0, 200))).toEqual({ zoom: 0.5, turn: 0 });
    expect(two.move(O, at(0, 200), at(0, 100))).toEqual({ zoom: 2, turn: 0 });
  });
  it('round each other turn the view with them, either way and over the half turn', () => {
    const lost = (TURN_FROM * 180) / Math.PI;
    expect(Math.abs(round(0, 60) - (60 - lost))).toBeLessThan(1.01);
    expect(Math.abs(round(0, -60) + (60 - lost))).toBeLessThan(1.01);
    expect(Math.abs(round(150, 210) - (60 - lost))).toBeLessThan(1.01);
  });
  it('a pinch that rolls a little does not turn it', () => {
    expect(round(0, 8)).toBe(0);
  });
  it('a finger on the other gives nothing that is no number', () => {
    expect(new TwoFingers().move(O, O, at(0))).toEqual({ zoom: 1, turn: 0 });
  });
});
